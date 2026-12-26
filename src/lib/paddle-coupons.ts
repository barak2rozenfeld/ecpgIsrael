import { isSandbox } from "@/lib/paddle";
import { getPaddleInstance } from "@/lib/paddle-server";

const BASIC_PRICE_ID = isSandbox
  ? "pri_01maftwc86d5avy27xdtt8bptv"
  : "pri_01mafmrqrje4dhx9kxegaf3tg4";
const GUIDE_PRICE_ID = isSandbox
  ? "pri_01mammp5gje3qytx87626mdhjj"
  : "pri_01mammnyqrbh2j5mtv6vafzdev";
const LEGACY_GUIDE_PRICE_ID = isSandbox
  ? "pri_01maftwcr6dta4t4whsy6ajtr1"
  : "pri_01mafmrr0qxc6rw4385rta9pac";

function restrictTo(planId: "basic" | "guide" | "all") {
  if (planId === "basic") return [BASIC_PRICE_ID];
  if (planId === "guide") return [GUIDE_PRICE_ID];
  return [BASIC_PRICE_ID, GUIDE_PRICE_ID];
}

function shekelsToAgorot(value: string) {
  const amount = Number(value.replace(/[^\d.]/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("מחיר הקופון אינו תקין");
  }
  return Math.round(amount * 100);
}

function planAmount(planId: "basic" | "guide" | "all") {
  if (planId === "basic") return 2900;
  return 4900;
}

export async function createPaddleDiscount(input: {
  code: string;
  planId: "basic" | "guide" | "all";
  benefitType: "intro_price" | "percent";
  introPrice: string | null;
  percentOff: number | null;
  durationMonths: number;
  maxRedemptions: number | null;
  expiresAt: string | null;
  description: string;
}) {
  // A fixed shekel discount that is shared by both plans is calculated from the
  // professional price, so it can make the basic plan free or much cheaper
  // than the price written on the coupon.
  if (input.planId === "all" && input.benefitType !== "percent") {
    throw new Error(
      "קופון לשני המסלולים אפשר להגדיר רק באחוזים. מחיר קבוע מגדירים לכל מסלול בנפרד."
    );
  }
  const paddle = getPaddleInstance();
  const payload =
    input.benefitType === "percent"
      ? {
          type: "percentage" as const,
          amount: String(input.percentOff ?? 0),
        }
      : {
          type: "flat" as const,
          amount: String(planAmount(input.planId) - shekelsToAgorot(input.introPrice ?? "")),
          currencyCode: "ILS" as const,
        };

  if (payload.type === "flat" && Number(payload.amount) <= 0) {
    throw new Error("מחיר הקופון חייב להיות נמוך ממחיר המסלול");
  }
  if (
    payload.type === "percentage" &&
    !(input.percentOff && input.percentOff > 0 && input.percentOff <= 100)
  ) {
    throw new Error("אחוז ההנחה אינו תקין");
  }

  return paddle.discounts.create({
    description: input.description,
    code: input.code,
    enabledForCheckout: true,
    recur: true,
    maximumRecurringIntervals: input.durationMonths,
    usageLimit: input.maxRedemptions ?? undefined,
    expiresAt: input.expiresAt ?? undefined,
    restrictTo: restrictTo(input.planId),
    ...payload,
  });
}

export async function setPaddleDiscountEnabled(discountId: string, enabled: boolean) {
  const paddle = getPaddleInstance();
  await paddle.discounts.update(discountId, {
    enabledForCheckout: enabled,
  });
}

export async function findPaddleDiscountIdByCode(code: string) {
  const paddle = getPaddleInstance();
  const discounts = await paddle.discounts.list({ code: [code] }).next();
  return discounts[0]?.id ?? null;
}

export async function listPaddleDiscounts() {
  const paddle = getPaddleInstance();
  const list = paddle.discounts.list({ perPage: 200, status: ["active", "archived"] });
  const discounts = [];
  do {
    discounts.push(...(await list.next()));
  } while (list.hasMore && discounts.length < 2000);
  return discounts;
}

function planIdFromRestrictTo(restrictTo: string[] | null): "basic" | "guide" | "all" {
  if (!restrictTo || restrictTo.length === 0) return "all";
  const hasBasic = restrictTo.includes(BASIC_PRICE_ID);
  const hasGuide =
    restrictTo.includes(GUIDE_PRICE_ID) ||
    restrictTo.includes(LEGACY_GUIDE_PRICE_ID);
  if (hasBasic && hasGuide) return "all";
  if (hasBasic) return "basic";
  if (hasGuide) return "guide";
  return "all";
}

function introPriceFromFlat(planId: "basic" | "guide" | "all", amount: string) {
  const remaining = planAmount(planId) - Number(amount);
  if (!Number.isFinite(remaining) || remaining <= 0) return null;
  const shekels = remaining / 100;
  return Number.isInteger(shekels) ? `₪${shekels}` : `₪${shekels.toFixed(2)}`;
}

export function couponFromPaddleDiscount(discount: {
  id: string;
  code: string | null;
  status: string;
  enabledForCheckout: boolean;
  type: string;
  amount: string;
  recur: boolean;
  maximumRecurringIntervals: number | null;
  usageLimit: number | null;
  restrictTo: string[] | null;
  expiresAt: string | null;
  timesUsed: number | null;
  description: string;
}) {
  if (!discount.code) return null;

  const planId = planIdFromRestrictTo(discount.restrictTo);
  const durationMonths = discount.recur
    ? discount.maximumRecurringIntervals && discount.maximumRecurringIntervals > 0
      ? discount.maximumRecurringIntervals
      : 1
    : 1;
  const percent = discount.type === "percentage";
  const percentOff = percent ? Number(discount.amount) : null;
  const introPrice = percent ? null : introPriceFromFlat(planId, discount.amount);

  if (percent && !(percentOff && percentOff > 0 && percentOff <= 100)) return null;
  if (!percent && !introPrice) return null;

  return {
    code: discount.code.trim().toUpperCase(),
    plan_id: planId,
    benefit_type: percent ? ("percent" as const) : ("intro_price" as const),
    intro_price: introPrice,
    percent_off: percentOff,
    duration_months: durationMonths,
    max_redemptions: discount.usageLimit,
    times_used: discount.timesUsed ?? 0,
    expires_at: discount.expiresAt,
    active: discount.status === "active" && discount.enabledForCheckout,
    note: discount.description,
    paddle_discount_id: discount.id,
  };
}
