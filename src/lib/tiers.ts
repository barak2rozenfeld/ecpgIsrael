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
      "הפקת PDF מעוצב וקובץ Word",
      "שליחה בוואטסאפ ובמייל",
      "דוחות ללא הגבלה",
      "חשבון אישי למדריכה או למדריך",
      "הדוח לא נשמר באתר, ולכן כדאי לשמור את קובץ ה־PDF",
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
    features: [
      "מילוי, קובצי PDF ו־Word ושליחה, כמו במסלול הבסיסי",
      "שמירה אוטומטית והדוחות שלי",
      "בחירת מעון קיים ביצירת דוח",
      "המשך מהביקור הקודם",
      "מיתוג אישי על הדוח",
      "הילי העוזרת האישית: מילוי דוח מדיבור* או מטקסט וחיפוש בדוחות השמורים (*הדיבור בדפדפן ובמכשיר תומכים)",
      "עד 40 דוחות עם הילי בחודש",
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
      "לצוות של כמה מדריכות ומדריכים",
      "התאמה לפי הצרכים של הארגון",
      "מתחילים בשיחה, ולא בתשלום באתר",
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
