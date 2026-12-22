import { NextResponse } from "next/server";
import {
  couponSummary,
  fallbackCoupon,
  normalizeCoupon,
  type PublicCoupon,
} from "@/lib/coupons";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { code?: string } | null;
  const code = normalizeCoupon(body?.code ?? "");
  if (!code) {
    return NextResponse.json({ ok: false, error: "נא להזין קוד קופון" }, { status: 400 });
  }

  if (isAdminConfigured()) {
    try {
      const admin = createAdminClient();
      const { data, error } = await admin
        .from("coupons")
        .select(
          "code, plan_id, benefit_type, intro_price, percent_off, duration_months, max_redemptions, times_used, expires_at, active"
        )
        .eq("code", code)
        .maybeSingle();

      if (!error && data) {
        const expired = data.expires_at && new Date(data.expires_at) < new Date();
        const exhausted =
          data.max_redemptions != null && data.times_used >= data.max_redemptions;
        if (!data.active || expired || exhausted) {
          return NextResponse.json({ ok: false, error: "קוד הקופון לא תקף" }, { status: 400 });
        }
        const coupon: PublicCoupon = {
          code: data.code,
          planId: data.plan_id,
          benefitType: data.benefit_type,
          introPrice: data.intro_price,
          percentOff: data.percent_off,
          durationMonths: data.duration_months,
          summary: couponSummary({
            planId: data.plan_id,
            benefitType: data.benefit_type,
            introPrice: data.intro_price,
            percentOff: data.percent_off,
            durationMonths: data.duration_months,
          }),
        };
        return NextResponse.json({ ok: true, coupon });
      }
    } catch {
      /* fall through to the built-in coupon until the table exists */
    }
  }

  const fallback = fallbackCoupon(code);
  if (!fallback) {
    return NextResponse.json({ ok: false, error: "קוד הקופון לא תקף" }, { status: 400 });
  }
  return NextResponse.json({ ok: true, coupon: fallback });
}
