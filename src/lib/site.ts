export const site = {
  name: "דוח הדרכה",
  version: "1.24.0",
  tagline: "טופס תיעוד למדריכות ולמדריכים בגיל הרך",
  description:
    "טופס תיעוד למדריכות ולמדריכים חינוכיים: אפשר למלא את דוח ההדרכה בעברית, להפיק PDF מעוצב או Word ולשלוח בוואטסאפ או במייל בדקות.",
  url: "https://ecpgisrael.space",
  email: "ecpg.israel@gmail.com",
  phone: "053-531-6043",
  whatsapp: "972535316043",
  /** The service is run by a private person. The name is the one Paddle verified. */
  operatorName: "Barak Rozenfeld Yechiel",
};

export const whatsappLink = site.whatsapp ? `https://wa.me/${site.whatsapp}` : "";
export const orgEmailLink = site.email
  ? `mailto:${site.email}?subject=${encodeURIComponent("פנייה למסלול ארגוני, דוח הדרכה")}`
  : "";
export const hasContact = Boolean(site.email || site.phone || site.whatsapp);
