export const site = {
  name: "רצף",
  tagline: "דוחות הדרכה למדריכות הגיל הרך",
  description:
    "רצף הוא הכלי הכי פשוט למדריכות חינוכיות ליצור דוח הדרכה מקצועי בעברית, להפיק PDF מעוצב ולשתף בוואטסאפ — בדקות.",
  // פרטי הקשר — יש להחליף בערכים אמיתיים
  email: "", // לדוגמה: hello@retzef.co.il
  phone: "", // לדוגמה: 050-0000000
  whatsapp: "", // מספר בפורמט בינלאומי בלי + או 0, לדוגמה: 9725XXXXXXXX
};

export const whatsappLink = site.whatsapp ? `https://wa.me/${site.whatsapp}` : "";
export const hasContact = Boolean(site.email || site.phone || site.whatsapp);
