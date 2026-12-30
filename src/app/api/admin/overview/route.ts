import { NextResponse } from "next/server";
import { adminEmails, getAdminUser } from "@/lib/admin";
import { billingTotals, isDemoSubscription, summarizeAccountBilling } from "@/lib/admin-billing";
import { resolveCrmKind } from "@/lib/crm";
import {
  couponFromPaddleDiscount,
  listPaddleDiscounts,
} from "@/lib/paddle-coupons";
import { latestConsentsByUserIds } from "@/lib/legal-consent";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { unsubscribePath } from "@/lib/unsubscribe";
import { subscriptionGrantsPaidAccess, type MirroredSubscription } from "@/lib/paddle-access";

function planLabel(
  isAdmin: boolean,
  inActiveOrg: boolean,
  paidPlan: "basic" | "guide" | null
) {
  if (isAdmin) return "ניהול";
  if (inActiveOrg) return "ארגוני";
  if (paidPlan === "guide") return "מקצועי";
  if (paidPlan === "basic") return "בסיסי";
  return "אין מנוי";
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
      .select("id, full_name, phone, tier, org_id, paddle_customer_id, created_at")
      .order("id")
      .range(from, to)
  );
  const profilesResult = profilesWithPhone.error
    ? await fetchAll((from, to) =>
        admin
          .from("profiles")
          .select("id, full_name, tier, org_id, paddle_customer_id, created_at")
          .order("id")
          .range(from, to)
      )
    : profilesWithPhone;
  const profiles = profilesResult.data;

  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));

  const { data: orgs, error: orgsError } = await fetchAll((from, to) =>
    admin.from("orgs").select("id, active").order("id").range(from, to)
  );
  const closedOrgIds = new Set(
    (orgs ?? []).filter((org) => org.active === false).map((org) => org.id as string)
  );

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

  const { data: customers, error: customersError } = await fetchAll((from, to) =>
    admin.from("customers").select("customer_id, email").order("customer_id").range(from, to)
  );
  const { data: subscriptions, error: subscriptionsError } = await fetchAll((from, to) =>
    admin
      .from("subscriptions")
      .select(
        "subscription_id, customer_id, status, price_id, product_id, scheduled_change_action, scheduled_change_at, updated_at"
      )
      .order("updated_at", { ascending: false })
      .order("subscription_id")
      .range(from, to)
  );
  // A failed read must show as "not available", never as zero subscribers.
  const billingReady =
    !customersError && !subscriptionsError && !profilesResult.error && !orgsError;

  const knownCustomerIds = new Set<string>();
  const customerIdsByEmail = new Map<string, string[]>();
  for (const customer of customers ?? []) {
    const customerId = customer.customer_id as string;
    const email = String(customer.email ?? "").trim().toLowerCase();
    knownCustomerIds.add(customerId);
    customerIdsByEmail.set(email, [...(customerIdsByEmail.get(email) ?? []), customerId]);
  }
  const subscriptionsByCustomer = new Map<string, MirroredSubscription[]>();
  for (const subscription of (subscriptions ?? []) as MirroredSubscription[]) {
    const list = subscriptionsByCustomer.get(subscription.customer_id) ?? [];
    list.push(subscription);
    subscriptionsByCustomer.set(subscription.customer_id, list);
  }
  const matchedCustomerIds = new Set<string>();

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
      const email = user.email.trim().toLowerCase();
      const consent = consentByUser.get(user.id);
      const profile = profileById.get(user.id);
      const crm = crmByUser.get(user.id);
      const crmKind = resolveCrmKind(user.email, crm?.kind ?? "auto");

      const customerIds = new Set(customerIdsByEmail.get(email) ?? []);
      const linked = profile?.paddle_customer_id as string | null | undefined;
      if (linked && knownCustomerIds.has(linked)) customerIds.add(linked);
      for (const customerId of customerIds) matchedCustomerIds.add(customerId);

      const isAdmin = adminEmails().includes(email);
      const orgId = profile?.org_id as string | null | undefined;
      const inActiveOrg = Boolean(orgId) && !closedOrgIds.has(orgId as string);
      const billing = summarizeAccountBilling({
        isAdmin,
        inActiveOrg,
        subscriptions: [...customerIds].flatMap((id) => subscriptionsByCustomer.get(id) ?? []),
      });

      return {
        ...user,
        full_name: profile?.full_name ?? "",
        phone: "phone" in (profile ?? {}) ? String((profile as { phone?: string | null }).phone ?? "") : "",
        crm_kind: crmKind,
        crm_kind_override: crm?.kind ?? "auto",
        crm_note: crm?.note ?? "",
        tier: planLabel(isAdmin, inActiveOrg, billing.paid_plan),
        ...billing,
        // Paddle creates a customer once the email is entered at the checkout.
        opened_checkout: customerIds.size > 0,
        terms_accepted: consent?.terms_accepted ?? false,
        marketing_opt_in: consent?.marketing_opt_in ?? false,
        consent_at: consent?.accepted_at ?? null,
        unsubscribe_path: consent?.marketing_opt_in ? unsubscribePath(user.id) : "",
      };
    });

  const paidWithoutAccount = new Set(
    (customers ?? [])
      .filter(
        (customer) =>
          !matchedCustomerIds.has(customer.customer_id as string) &&
          (subscriptionsByCustomer.get(customer.customer_id as string) ?? []).some(
            (row) => !isDemoSubscription(row) && subscriptionGrantsPaidAccess(row)
          )
      )
      .map((customer) => String(customer.email ?? "").trim().toLowerCase())
  ).size;

  return NextResponse.json({
    schemaReady,
    crmReady,
    billing: billingReady
      ? { ...billingTotals(mappedUsers), paidWithoutAccount }
      : null,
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
