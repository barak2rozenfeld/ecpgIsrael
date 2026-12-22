import { orgEmailLink, whatsappLink } from "@/lib/site";

/**
 * Paid pricing tiers.
 * Prices are placeholders — edit `price` / `period` freely.
 * `paddlePriceId` is the live Paddle monthly price for that plan.
 */
export type PricingTier = {
  id: "basic" | "guide" | "org";
  name: string;
  tagline: string;
  price: string;
  period: string;
  highlighted?: boolean;
  badge?: string;
  features: string[];
  cta: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
  paddlePriceId?: string;
};

export const tiers: PricingTier[] = [
  {
    id: "basic",
    name: "בסיסי",
    tagline: "למילוי דוח הדרכה שוטף",
    price: "₪29",
    period: "לחודש",
    features: [
      "מילוי דוח הדרכה",
      "הפקת PDF מעוצב",
      "שיתוף בוואטסאפ",
      "מדריך אחד",
    ],
    cta: { label: "הצטרפו למסלול בסיסי", href: "/signup" },
    paddlePriceId: "pri_01mafmrqrje4dhx9kxegaf3tg4",
  },
  {
    id: "guide",
    name: "מקצועי",
    tagline: "לעבודה מלאה בשטח",
    price: "₪39",
    period: "לחודש",
    highlighted: true,
    badge: "הכי פופולרי",
    features: [
      "כל מה שבמסלול בסיסי",
      "דוחות ללא הגבלה",
      "היסטוריית דוחות ושמירה בענן",
      "פרופילי מעונות שמורים",
      "המשך מהביקור הקודם",
      "מיתוג אישי על הדוח",
    ],
    cta: { label: "הצטרפו למסלול מקצועי", href: "/signup" },
    paddlePriceId: "pri_01mafmrr0qxc6rw4385rta9pac",
  },
  {
    id: "org",
    name: "ארגוני",
    tagline: "למעונות, רשתות ורשויות",
    price: "בהתאמה",
    period: "לפי מספר מדריכים",
    features: [
      "כל מה שבמסלול מקצועי",
      "ניהול מספר מדריכים",
      "לוח בקרה ארגוני",
      "הרשאות והזמנת צוות",
      "יצירת קשר ישירה",
    ],
    cta: { label: "שלחו מייל", href: orgEmailLink },
    secondaryCta: whatsappLink
      ? { label: "או בוואטסאפ", href: whatsappLink }
      : undefined,
  },
];
