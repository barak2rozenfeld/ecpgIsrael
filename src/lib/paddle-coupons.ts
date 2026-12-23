import { isSandbox } from "@/lib/paddle";
import { getPaddleInstance } from "@/lib/paddle-server";

const BASIC_PRICE_ID = isSandbox
  ? "pri_01maftwc86d5avy27xdtt8bptv"
  : "pri_01mafmrqrje4dhx9kxegaf3tg4";
const GUIDE_PRICE_ID = isSandbox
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
  return 3900;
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
  if (payload.type === "percentage" && (!(input.percentOff && input.percentOff > 0))) {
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
