import { NextResponse } from "next/server";
import { hebrewError } from "@/lib/hebrew-error";
import { getAdminUser } from "@/lib/admin";
import { couponSummary, normalizeCoupon } from "@/lib/coupons";
import {
  createPaddleDiscount,
  findPaddleDiscountIdByCode,
  setPaddleDiscountEnabled,
} from "@/lib/paddle-coupons";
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

  const planId = body.plan_id ?? "guide";
  const benefitType = body.benefit_type ?? "intro_price";
  const durationMonths = body.duration_months ?? 3;
  const introPrice = body.intro_price || null;
  const percentOff = body.percent_off ?? null;

  let paddleDiscountId: string | null = null;
  try {
    paddleDiscountId = await findPaddleDiscountIdByCode(code);
    if (!paddleDiscountId) {
      const discount = await createPaddleDiscount({
        code,
        planId,
        benefitType,
        introPrice,
        percentOff,
        durationMonths,
        maxRedemptions: body.max_redemptions ?? null,
        expiresAt: body.expires_at || null,
        description:
          body.note?.trim() ||
          couponSummary({
            planId,
            benefitType,
            introPrice,
            percentOff,
            durationMonths,
          }),
      });
      paddleDiscountId = discount.id;
    } else if (body.active === false) {
      await setPaddleDiscountEnabled(paddleDiscountId, false);
    }
  } catch (error) {
    console.error("coupon create in Paddle failed", error);
    return NextResponse.json(
      {
        error: hebrewError(error, "לא ניתן ליצור את הקופון בקופה של Paddle"),
      },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("coupons")
    .insert({
      code,
      plan_id: planId,
      benefit_type: benefitType,
      intro_price: introPrice,
      percent_off: percentOff,
      duration_months: durationMonths,
      max_redemptions: body.max_redemptions ?? null,
      expires_at: body.expires_at || null,
      active: body.active ?? true,
      note: body.note ?? "",
      paddle_discount_id: paddleDiscountId,
    })
    .select("*")
    .single();

  if (error) {
    console.error("coupon save failed", error.message);
    return NextResponse.json(
      { error: error.code === "23505" ? "קוד הקופון כבר קיים" : "שמירת הקופון נכשלה. אפשר לנסות שוב." },
      { status: 400 }
    );
  }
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
  const { data: existing, error: existingError } = await admin
    .from("coupons")
    .select("id, code, paddle_discount_id, active")
    .eq("id", body.id)
    .maybeSingle();

  if (existingError || !existing) {
    return NextResponse.json({ error: "הקופון לא נמצא" }, { status: 404 });
  }

  if (body.active !== undefined) {
    try {
      const discountId =
        (existing.paddle_discount_id as string | null) ||
        (await findPaddleDiscountIdByCode(existing.code as string));
      if (discountId) {
        await setPaddleDiscountEnabled(discountId, body.active);
        patch.paddle_discount_id = discountId;
      }
    } catch (error) {
      console.error("coupon update in Paddle failed", error);
      return NextResponse.json(
        {
          error: hebrewError(error, "לא ניתן לעדכן את הקופון בקופה של Paddle"),
        },
        { status: 400 }
      );
    }
  }

  const { data, error } = await admin
    .from("coupons")
    .update(patch)
    .eq("id", body.id)
    .select("*")
    .single();

  if (error) {
    console.error("coupon save failed", error.message);
    return NextResponse.json(
      { error: error.code === "23505" ? "קוד הקופון כבר קיים" : "שמירת הקופון נכשלה. אפשר לנסות שוב." },
      { status: 400 }
    );
  }
  return NextResponse.json({ coupon: data });
}
