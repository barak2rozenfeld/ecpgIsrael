import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/admin";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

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
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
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

  const { data: profiles } = await admin
    .from("profiles")
    .select("id, full_name, tier, created_at");

  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));

  const { data: events, error: eventsError } = await admin
    .from("account_events")
    .select("event, created_at")
    .gte("created_at", since);

  const { data: coupons, error: couponsError } = await admin
    .from("coupons")
    .select("*")
    .order("created_at", { ascending: false });

  const schemaReady = !eventsError && !couponsError;
  const signedUpLastMonth = users.filter((user) => user.created_at >= since).length;
  const deletedLastMonth = (events ?? []).filter((event) => event.event === "delete").length;
  const signupEventsLastMonth = (events ?? []).filter((event) => event.event === "signup").length;

  return NextResponse.json({
    schemaReady,
    stats: {
      totalUsers: users.length,
      signedUpLastMonth,
      deletedLastMonth: schemaReady ? deletedLastMonth : null,
      signupEventsLastMonth: schemaReady ? signupEventsLastMonth : null,
      activeCoupons: (coupons ?? []).filter((coupon) => coupon.active).length,
    },
    users: users
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((user) => ({
        ...user,
        full_name: profileById.get(user.id)?.full_name ?? "",
        tier: profileById.get(user.id)?.tier ?? "",
      })),
    coupons: coupons ?? [],
  });
}
