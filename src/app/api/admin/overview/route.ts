import { NextResponse } from "next/server";
import { adminEmails, getAdminUser } from "@/lib/admin";
import { resolveCrmKind } from "@/lib/crm";
import {
  couponFromPaddleDiscount,
  listPaddleDiscounts,
} from "@/lib/paddle-coupons";
import { latestConsentsByUserIds } from "@/lib/legal-consent";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { unsubscribePath } from "@/lib/unsubscribe";

const BASIC_PRICE_IDS = new Set([
  "pri_01mafmrqrje4dhx9kxegaf3tg4",
  "pri_01maftwc86d5avy27xdtt8bptv",
]);
const GUIDE_PRICE_IDS = new Set([
  "pri_01mafmrr0qxc6rw4385rta9pac",
  "pri_01maftwcr6dta4t4whsy6ajtr1",
  "pri_01mammnyqrbh2j5mtv6vafzdev",
  "pri_01mammp5gje3qytx87626mdhjj",
]);

function planLabel(email: string, priceId: string | null, status: string | null) {
  if (adminEmails().includes(email.trim().toLowerCase())) return "ניהול";
  if (status !== "active" && status !== "trialing" && status !== "past_due") {
    return "אין מנוי";
  }
  if (priceId && GUIDE_PRICE_IDS.has(priceId)) return "מקצועי";
  if (priceId && BASIC_PRICE_IDS.has(priceId)) return "בסיסי";
  return "מנוי פעיל";
}

function daysAgo(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

export async function GET() {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return NextResponse.json({ error: "אין הרשאה" }, { status: 403 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "חסר מפתח ניהול של Supabase" }, { status: 500 });
  }

  const admin = createAdminClient();
  const since = daysAgo(30);

  const users: { id: string; email: string; created_at: string; last_sign_in_at: string | null }[] = [];
  for (let page = 1; page <= 500; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 });
    if (error) {
      console.error("admin user list failed", error.message);
      return NextResponse.json({ error: "לא ניתן לטעון את רשימת המשתמשים כרגע." }, { status: 500 });
    }
    for (const user of data.users) {
      users.push({
        id: user.id,
        email: user.email ?? "",
        created_at: user.created_at,
        last_sign_in_at: user.last_sign_in_at ?? null,
      });
    }
    if (data.users.length < 100) break;
  }

  const profilesWithPhone = await fetchAll((from, to) =>
    admin
      .from("profiles")
      .select("id, full_name, phone, tier, org_id, created_at")
      .order("id")
      .range(from, to)
  );
  const profiles = profilesWithPhone.error
    ? (
        await fetchAll((from, to) =>
          admin
            .from("profiles")
            .select("id, full_name, tier, org_id, created_at")
            .order("id")
            .range(from, to)
        )
      ).data
    : profilesWithPhone.data;

  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));

  const { data: crmRows, error: crmError } = await fetchAll((from, to) =>
    admin.from("crm_contacts").select("user_id, kind, note").order("user_id").range(from, to)
  );
  const crmByUser = new Map(
    (crmRows ?? []).map((row) => [
      row.user_id as string,
      { kind: String(row.kind ?? "auto"), note: String(row.note ?? "") },
    ])
  );
  let consentByUser = new Map<
    string,
    { terms_accepted: boolean; marketing_opt_in: boolean; accepted_at: string }
  >();
  try {
    consentByUser = await latestConsentsByUserIds(users.map((user) => user.id));
  } catch (consentError) {
    console.error("Legal consent lookup failed:", consentError);
  }

  const { data: customers } = await fetchAll((from, to) =>
    admin.from("customers").select("customer_id, email").order("customer_id").range(from, to)
  );
  const { data: subscriptions } = await fetchAll((from, to) =>
    admin
      .from("subscriptions")
      .select("customer_id, status, price_id, updated_at")
      .order("updated_at", { ascending: false })
      .range(from, to)
  );

  const customerByEmail = new Map(
    (customers ?? []).map((customer) => [
      String(customer.email ?? "").trim().toLowerCase(),
      customer.customer_id as string,
    ])
  );
  const subscriptionByCustomer = new Map<string, { status: string; price_id: string }>();
  for (const subscription of subscriptions ?? []) {
    const customerId = subscription.customer_id as string;
    if (!subscriptionByCustomer.has(customerId)) {
      subscriptionByCustomer.set(customerId, {
        status: subscription.status as string,
        price_id: subscription.price_id as string,
      });
    }
  }

  const { data: events, error: eventsError } = await fetchAll((from, to) =>
    admin
      .from("account_events")
      .select("event, created_at")
      .gte("created_at", since)
      .order("created_at")
      .range(from, to)
  );

  const { data: coupons, error: couponsError } = await fetchAll((from, to) =>
    admin.from("coupons").select("*").order("created_at", { ascending: false }).range(from, to)
  );

  const syncedCoupons = await syncPaddleCoupons(admin, coupons ?? []);

  const schemaReady = !eventsError && !couponsError;
  const crmReady = !crmError && !profilesWithPhone.error;
  const signedUpLastMonth = users.filter((user) => user.created_at >= since).length;
  const deletedLastMonth = (events ?? []).filter((event) => event.event === "delete").length;
  const signupEventsLastMonth = (events ?? []).filter((event) => event.event === "signup").length;

  const mappedUsers = users
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((user) => {
      const customerId = customerByEmail.get(user.email.trim().toLowerCase());
      const subscription = customerId
        ? subscriptionByCustomer.get(customerId)
        : undefined;
      const consent = consentByUser.get(user.id);
      const profile = profileById.get(user.id);
      const crm = crmByUser.get(user.id);
      const crmKind = resolveCrmKind(user.email, crm?.kind ?? "auto");
      return {
        ...user,
        full_name: profile?.full_name ?? "",
        phone: "phone" in (profile ?? {}) ? String((profile as { phone?: string | null }).phone ?? "") : "",
        crm_kind: crmKind,
        crm_kind_override: crm?.kind ?? "auto",
        crm_note: crm?.note ?? "",
        tier: profile?.org_id
          ? "ארגוני"
          : planLabel(
              user.email,
              subscription?.price_id ?? null,
              subscription?.status ?? null
            ),
        terms_accepted: consent?.terms_accepted ?? false,
        marketing_opt_in: consent?.marketing_opt_in ?? false,
        consent_at: consent?.accepted_at ?? null,
        unsubscribe_path: consent?.marketing_opt_in ? unsubscribePath(user.id) : "",
      };
    });

  return NextResponse.json({
    schemaReady,
    crmReady,
    stats: {
      totalUsers: users.length,
      signedUpLastMonth,
      deletedLastMonth: schemaReady ? deletedLastMonth : null,
      signupEventsLastMonth: schemaReady ? signupEventsLastMonth : null,
      activeCoupons: syncedCoupons.filter((coupon) => coupon.active).length,
      realUsers: mappedUsers.filter((user) => user.crm_kind === "real").length,
      testerUsers: mappedUsers.filter((user) => user.crm_kind === "tester").length,
      adminUsers: mappedUsers.filter((user) => user.crm_kind === "admin").length,
      internalUsers: mappedUsers.filter((user) => user.crm_kind === "internal").length,
    },
    users: mappedUsers,
    coupons: syncedCoupons,
  });
}

async function syncPaddleCoupons(
  admin: ReturnType<typeof createAdminClient>,
  coupons: Array<Record<string, unknown>>
) {
  try {
    const discounts = await listPaddleDiscounts();
    const byCode = new Map(
      coupons.map((coupon) => [String(coupon.code ?? "").toUpperCase(), coupon])
    );

    for (const discount of discounts) {
      const mapped = couponFromPaddleDiscount(discount);
      if (!mapped) continue;

      const existing = byCode.get(mapped.code);
      if (!existing) {
        const { data } = await admin.from("coupons").insert(mapped).select("*").maybeSingle();
        if (data) byCode.set(mapped.code, data);
        continue;
      }

      const patch: Record<string, unknown> = {
        times_used: mapped.times_used,
      };
      if (!existing.paddle_discount_id) {
        patch.paddle_discount_id = mapped.paddle_discount_id;
      }

      const { data } = await admin
        .from("coupons")
        .update(patch)
        .eq("id", existing.id)
        .select("*")
        .maybeSingle();
      if (data) byCode.set(mapped.code, data);
    }

    return Array.from(byCode.values()).sort((a, b) =>
      String(b.created_at ?? "").localeCompare(String(a.created_at ?? ""))
    );
  } catch (error) {
    console.error("Paddle coupon sync failed:", error);
    return coupons;
  }
}
