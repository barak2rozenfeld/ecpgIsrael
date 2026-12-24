import { orgEmailLink, whatsappLink } from "@/lib/site";
import { isSandbox } from "@/lib/paddle";

/**
 * Paid pricing tiers.
 * Live and sandbox both show the Hebrew ILS catalog.
 * Price IDs stay environment-specific and must never be mixed.
 */
export type BillingPeriod = "month" | "year";

export type PricingTier = {
  id: string;
  name: string;
  tagline: string;
  price: string;
  period: string;
  yearlyPrice?: string;
  yearlyPeriod?: string;
  highlighted?: boolean;
  badge?: string;
  features: string[];
  cta: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
  paddlePriceId?: string;
  paddleYearlyPriceId?: string;
  trialDays?: number;
};

const hebrewPlanCopy = {
  basic: {
    id: "basic",
    name: "בסיסי",
    tagline: "למילוי דוח הדרכה שוטף",
    price: "₪29",
    period: "לחודש",
    features: [
      "מילוי דוח הדרכה",
      "הפקת PDF מעוצב",
      "שיתוף בוואטסאפ",
      "דוחות ללא הגבלה",
      "חשבון אישי למדריכה או למדריך",
    ],
    cta: { label: "להצטרפות למסלול בסיסי", href: "/signup" },
  },
  guide: {
    id: "guide",
    name: "מקצועי",
    tagline: "לעבודה מלאה בשטח",
    price: "₪49",
    period: "לחודש",
    highlighted: true,
    badge: "הכי פופולרי",
    features: [
      "כל מה שבמסלול בסיסי",
      "דוחות ללא הגבלה",
      "שמירה אוטומטית והדוחות שלי",
      "בחירת מעון קיים ביצירת דוח",
      "המשך מהביקור הקודם",
      "מיתוג אישי על הדוח",
      "הילי העוזרת האישית, שיחה עם אווטאר אחרי התחברות, מילוי דוח וחיפוש דוחות שמורים",
    ],
    cta: { label: "להצטרפות למסלול מקצועי", href: "/signup" },
  },
  org: {
    id: "org",
    name: "ארגוני",
    tagline: "למעונות, רשתות ורשויות",
    price: "בהתאמה",
    period: "לפי מספר מדריכות ומדריכים",
    features: [
      "כל מה שבמסלול מקצועי",
      "ניהול מספר מדריכות ומדריכים",
      "לוח בקרה ארגוני",
      "הרשאות והזמנת צוות",
      "יצירת קשר ישירה",
    ],
    cta: { label: "לשליחת מייל", href: orgEmailLink },
    secondaryCta: whatsappLink
      ? { label: "או בוואטסאפ", href: whatsappLink }
      : undefined,
  },
} as const;

export const liveTiers: PricingTier[] = [
  {
    ...hebrewPlanCopy.basic,
    features: [...hebrewPlanCopy.basic.features],
    paddlePriceId: "pri_01mafmrqrje4dhx9kxegaf3tg4",
  },
  {
    ...hebrewPlanCopy.guide,
    features: [...hebrewPlanCopy.guide.features],
    paddlePriceId: "pri_01mammnyqrbh2j5mtv6vafzdev",
  },
  {
    ...hebrewPlanCopy.org,
    features: [...hebrewPlanCopy.org.features],
  },
];

export const sandboxTiers: PricingTier[] = [
  {
    ...hebrewPlanCopy.basic,
    features: [...hebrewPlanCopy.basic.features],
    paddlePriceId: "pri_01maftwc86d5avy27xdtt8bptv",
  },
  {
    ...hebrewPlanCopy.guide,
    features: [...hebrewPlanCopy.guide.features],
    paddlePriceId: "pri_01mammp5gje3qytx87626mdhjj",
  },
  {
    ...hebrewPlanCopy.org,
    features: [...hebrewPlanCopy.org.features],
  },
];

export const tiers: PricingTier[] = isSandbox ? sandboxTiers : liveTiers;

export function tierPriceId(tier: PricingTier, period: BillingPeriod) {
  if (period === "year" && tier.paddleYearlyPriceId) {
    return tier.paddleYearlyPriceId;
  }
  return tier.paddlePriceId;
}
