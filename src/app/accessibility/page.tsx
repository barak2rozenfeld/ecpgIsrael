import type { Metadata } from "next";
import Background from "@/components/Background";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { site, whatsappLink, hasContact } from "@/lib/site";

export const metadata: Metadata = {
  title: "הצהרת נגישות",
  description: `הצהרת הנגישות של ${site.name}.`,
};

export default function AccessibilityPage() {
  return (
    <>
      <Background />
      <Navbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-14">
        <article className="rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-xl shadow-violet-900/5 backdrop-blur sm:p-10">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            הצהרת נגישות
          </h1>
          <div className="mt-6 space-y-5 text-[15px] leading-7 text-slate-700">
            <p>
              אנו ב{site.name} רואים חשיבות רבה במתן שירות שוויוני לכלל
              המשתמשים, ופועלים להנגשת האתר והשירות לאנשים עם מוגבלות בהתאם
              לחוק שוויון זכויות לאנשים עם מוגבלות ולתקנות שהותקנו מכוחו, וכן
              בהתאם לתקן הישראלי (ת&quot;י 5568) ולהנחיות WCAG 2.1 ברמה AA ככל
              שהדבר ניתן.
            </p>
            <h2 className="pt-2 text-xl font-bold text-slate-900">
              מה הונגש באתר
            </h2>
            <ul className="list-disc space-y-2 pr-5">
              <li>מבנה סמנטי ותמיכה בניווט באמצעות מקלדת.</li>
              <li>ניגודיות צבעים וגודל טקסט קריאים.</li>
              <li>טקסט חלופי לרכיבים גרפיים משמעותיים.</li>
              <li>תמיכה בכיווניות עברית (RTL) לאורך כל האתר.</li>
              <li>כיבוד העדפת המשתמש להפחתת אנימציות (reduced motion).</li>
            </ul>
            <h2 className="pt-2 text-xl font-bold text-slate-900">
              פניות בנושא נגישות
            </h2>
            <p>
              נתקלתם בקושי בנגישות או יש לכם הצעה לשיפור? נשמח שתפנו אלינו ונפעל
              לטפל בכך בהקדם:
            </p>
            {hasContact ? (
              <ul className="space-y-1.5">
                {site.email && (
                  <li>
                    דוא&quot;ל:{" "}
                    <a
                      href={`mailto:${site.email}`}
                      className="font-semibold text-violet-700 hover:underline"
                      dir="ltr"
                    >
                      {site.email}
                    </a>
                  </li>
                )}
                {site.phone && (
                  <li>
                    טלפון:{" "}
                    <a
                      href={`tel:${site.phone.replace(/-/g, "")}`}
                      className="font-semibold text-violet-700 hover:underline"
                      dir="ltr"
                    >
                      {site.phone}
                    </a>
                  </li>
                )}
                {whatsappLink && (
                  <li>
                    וואטסאפ:{" "}
                    <a
                      href={whatsappLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-violet-700 hover:underline"
                    >
                      שליחת הודעה
                    </a>
                  </li>
                )}
              </ul>
            ) : (
              <p className="font-semibold text-slate-600">
                פרטי יצירת הקשר יעודכנו בקרוב.
              </p>
            )}
            <p className="pt-2 text-sm text-slate-500">
              הצהרה זו עודכנה לאחרונה בדצמבר 2026, והיא מתעדכנת מעת לעת עם
              התפתחות השירות.
            </p>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
