import type { Metadata } from "next";
import Background from "@/components/Background";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "מדיניות פרטיות",
  description: `מדיניות הפרטיות של ${site.name}.`,
};

export default function PrivacyPage() {
  return (
    <>
      <Background />
      <Navbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-14">
        <article className="rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-xl shadow-violet-900/5 backdrop-blur sm:p-10">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            מדיניות פרטיות
          </h1>
          <div className="mt-6 space-y-5 text-[15px] leading-7 text-slate-700">
            <p>
              מדיניות זו מסבירה כיצד {site.name} (&quot;השירות&quot;) אוסף
              ומשתמש במידע בעת השימוש באתר ובכלי יצירת הדוחות. השימוש בשירות
              מהווה הסכמה למדיניות זו.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              איזה מידע נאסף
            </h2>
            <ul className="list-disc space-y-2 pr-5">
              <li>
                <strong>תוכן הדוחות שאתן ממלאות</strong> — פרטי המעון, שמות הצוות
                ותוכן ההדרכה. מידע זה מעובד בדפדפן שלכן לצורך יצירת ה‑PDF.
              </li>
              <li>
                <strong>פרטי התחברות</strong> — לצורך הגישה לאזור יצירת הדוח.
              </li>
              <li>
                <strong>נתוני שימוש טכניים</strong> בסיסיים, ככל שנדרשים לתפעול
                ולאבטחת השירות.
              </li>
            </ul>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              שימוש במידע
            </h2>
            <p>
              המידע משמש אך ורק לצורך הפעלת השירות: יצירת הדוחות, שיתופם על ידיכן
              ושיפור הכלי. איננו מוכרים מידע אישי לצדדים שלישיים.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              יצירת ה‑PDF והשיתוף
            </h2>
            <p>
              הפקת ה‑PDF מתבצעת מקומית בדפדפן. השיתוף בוואטסאפ מתבצע ביוזמתכן
              ובבחירתכן, ואנו איננו צד להעברת הקובץ.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">זכויותיכן</h2>
            <p>
              בהתאם לחוק הגנת הפרטיות, באפשרותכן לפנות אלינו בכל שאלה הנוגעת
              למידע שלכן
              {site.email ? (
                <>
                  {" "}
                  בכתובת{" "}
                  <a
                    href={`mailto:${site.email}`}
                    className="font-semibold text-violet-700 hover:underline"
                    dir="ltr"
                  >
                    {site.email}
                  </a>
                </>
              ) : null}
              .
            </p>

            <p className="pt-2 text-sm text-slate-500">
              מדיניות זו עשויה להתעדכן, בין היתר עם הוספת מסלולי מנוי ותשלום.
              עדכון אחרון: דצמבר 2026.
            </p>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
