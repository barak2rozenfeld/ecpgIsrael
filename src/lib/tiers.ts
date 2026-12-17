/**
 * Pricing tiers for רצף.
 * Prices are placeholders — edit `price` / `period` freely.
 * `paddlePriceId` will be filled per tier once Paddle products exist.
 */
export type PricingTier = {
  id: "free" | "guide" | "org";
  name: string;
  tagline: string;
  price: string;
  period: string;
  highlighted?: boolean;
  badge?: string;
  features: string[];
  cta: { label: string; href: string };
  paddlePriceId?: string;
};

export const tiers: PricingTier[] = [
  {
    id: "free",
    name: "חינם",
    tagline: "להתנסות ולהכיר",
    price: "₪0",
    period: "לתמיד",
    features: [
      "עד 3 דוחות בחודש",
      "הפקת PDF מעוצב",
      "שיתוף בוואטסאפ",
      "תבנית דוח הדרכה",
    ],
    cta: { label: "התחילו בחינם", href: "/signup" },
  },
  {
    id: "guide",
    name: "מדריכה",
    tagline: "לעבודה שוטפת בשטח",
    price: "₪39",
    period: "לחודש",
    highlighted: true,
    badge: "הכי פופולרי",
    features: [
      "דוחות ללא הגבלה",
      "היסטוריית דוחות ושמירה בענן",
      "פרופילי מעונות שמורים (מילוי אוטומטי)",
      "המשך מהביקור הקודם",
      "מיתוג אישי על הדוח",
      "גיבוי ושחזור בכל מכשיר",
    ],
    cta: { label: "שדרגו למדריכה", href: "/signup" },
  },
  {
    id: "org",
    name: "ארגון",
    tagline: "למעונות, רשתות ורשויות",
    price: "בהתאמה",
    period: "לפי מספר מדריכות",
    features: [
      "כל מה שבמסלול מדריכה",
      "ניהול מספר מדריכות",
      "לוח בקרה ארגוני",
      "הרשאות מנהלת והזמנת צוות",
      "תמיכה ייעודית",
    ],
    cta: { label: "דברו איתנו", href: "/signup" },
  },
];
