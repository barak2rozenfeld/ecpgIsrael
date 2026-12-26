export const site = {
  name: "דוח הדרכה",
  version: "1.14.0",
  tagline: "טופס תיעוד למדריכות ולמדריכים בגיל הרך",
  description:
    "טופס תיעוד למדריכות ולמדריכים חינוכיים: אפשר למלא את דוח ההדרכה בעברית, להפיק PDF מעוצב ולשתף בוואטסאפ בדקות.",
  email: "ecpg.israel@gmail.com",
  phone: "053-531-6043",
  whatsapp: "972535316043",
  /** Registered business details. Shown in the terms only when filled. */
  business: {
    legalName: "",
    registrationNumber: "",
    address: "",
  },
};

export const whatsappLink = site.whatsapp ? `https://wa.me/${site.whatsapp}` : "";
export const orgEmailLink = site.email
  ? `mailto:${site.email}?subject=${encodeURIComponent("פנייה למסלול ארגוני, דוח הדרכה")}`
  : "";
export const hasContact = Boolean(site.email || site.phone || site.whatsapp);
