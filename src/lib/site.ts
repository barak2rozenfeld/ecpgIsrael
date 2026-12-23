export const site = {
  name: "דוח הדרכה",
  version: "1.0.0",
  tagline: "טופס תיעוד למדריכות הגיל הרך",
  description:
    "טופס תיעוד למדריכות חינוכיות: ממלאים את דוח ההדרכה בעברית, מפיקים PDF מעוצב ומשתפים בוואטסאפ — בדקות.",
  email: "ecpg.israel@gmail.com",
  phone: "053-531-6043",
  whatsapp: "972535316043",
};

export const whatsappLink = site.whatsapp ? `https://wa.me/${site.whatsapp}` : "";
export const orgEmailLink = site.email
  ? `mailto:${site.email}?subject=${encodeURIComponent("פנייה למסלול ארגוני — דוח הדרכה")}`
  : "";
export const hasContact = Boolean(site.email || site.phone || site.whatsapp);
