import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/admin";
import { normalizeCoupon } from "@/lib/coupons";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

type CouponBody = {
  id?: string;
  code?: string;
  plan_id?: "basic" | "guide" | "all";
  benefit_type?: "intro_price" | "percent";
  intro_price?: string;
  percent_off?: number | null;
  duration_months?: number;
  max_redemptions?: number | null;
  expires_at?: string | null;
  active?: boolean;
  note?: string;
};

async function requireAdmin() {
  const user = await getAdminUser();
  if (!user) return NextResponse.json({ error: "אין הרשאה" }, { status: 403 });
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "חסר מפתח ניהול של Supabase" }, { status: 500 });
  }
  return null;
}

export async function POST(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const body = (await request.json()) as CouponBody;
  const code = normalizeCoupon(body.code ?? "");
  if (!/^[A-Z0-9]{2,32}$/.test(code)) {
    return NextResponse.json(
      { error: "קוד קופון יכול להכיל רק אותיות באנגלית ומספרים" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("coupons")
    .insert({
      code,
      plan_id: body.plan_id ?? "guide",
      benefit_type: body.benefit_type ?? "intro_price",
      intro_price: body.intro_price || null,
      percent_off: body.percent_off ?? null,
      duration_months: body.duration_months ?? 3,
      max_redemptions: body.max_redemptions ?? null,
      expires_at: body.expires_at || null,
      active: body.active ?? true,
      note: body.note ?? "",
    })
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ coupon: data });
}

export async function PATCH(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const body = (await request.json()) as CouponBody;
  if (!body.id) return NextResponse.json({ error: "חסר מזהה קופון" }, { status: 400 });

  const patch: Record<string, unknown> = {};
  for (const key of [
    "plan_id",
    "benefit_type",
    "intro_price",
    "percent_off",
    "duration_months",
    "max_redemptions",
    "expires_at",
    "active",
    "note",
  ] as const) {
    if (body[key] !== undefined) patch[key] = body[key];
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("coupons")
    .update(patch)
    .eq("id", body.id)
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ coupon: data });
}
