export type CouponPlanId = "basic" | "guide" | "all";
export type CouponBenefit = "intro_price" | "percent";

export type PublicCoupon = {
  code: string;
  planId: CouponPlanId;
  benefitType: CouponBenefit;
  introPrice: string | null;
  percentOff: number | null;
  durationMonths: number;
  summary: string;
};

export const professionalIntroCoupon = {
  code: "PRO3",
  planId: "guide" as const,
  months: 3,
  introPrice: "₪29",
  regularPrice: "₪39",
  summary:
    "3 החודשים הראשונים במסלול מקצועי ב־₪29 לחודש, ואחר כך ₪39 לחודש.",
};

export function normalizeCoupon(value: string) {
  return value.trim().toUpperCase();
}

export function couponSummary(coupon: {
  planId: CouponPlanId;
  benefitType: CouponBenefit;
  introPrice: string | null;
  percentOff: number | null;
  durationMonths: number;
}) {
  const plan =
    coupon.planId === "basic"
      ? "בסיסי"
      : coupon.planId === "guide"
        ? "מקצועי"
        : "בסיסי ומקצועי";
  const benefit =
    coupon.benefitType === "percent"
      ? `${coupon.percentOff}% הנחה`
      : `${coupon.introPrice} לחודש`;
  const duration =
    coupon.durationMonths === 1
      ? "לחודש הראשון"
      : `ל־${coupon.durationMonths} חודשים ראשונים`;
  return `${benefit} ${duration} במסלול ${plan}.`;
}

export function fallbackCoupon(code: string): PublicCoupon | null {
  if (normalizeCoupon(code) !== professionalIntroCoupon.code) return null;
  return {
    code: professionalIntroCoupon.code,
    planId: "guide",
    benefitType: "intro_price",
    introPrice: professionalIntroCoupon.introPrice,
    percentOff: null,
    durationMonths: professionalIntroCoupon.months,
    summary: professionalIntroCoupon.summary,
  };
}
