import type { Metadata } from "next";
import Link from "next/link";
import Background from "@/components/Background";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/refunds" },
  title: "מדיניות החזרים וביטולים",
  description: `מדיניות החזרים וביטולי מנוי של ${site.name}.`,
};

export default function RefundsPage() {
  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-14">
        <article className="rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-xl shadow-violet-900/5 backdrop-blur sm:p-10">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            מדיניות החזרים וביטולים
          </h1>
          <div className="mt-6 space-y-5 text-[15px] leading-7 text-slate-700">
            <p>
              מדיניות זו מסבירה כיצד ניתן לבטל מנוי ולקבל החזר עבור השימוש
              באתר {site.name}. כל המסלולים באתר הם מנוי חודשי. אין במדיניות זו
              כדי לגרוע מזכויות לפי חוק הגנת הצרכן, התשמ״א-1981, לרבות זכויות
              בביטול עסקת מכר מרחוק.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              ביטול מנוי
            </h2>
            <p>
              ניתן לבטל מנוי חודשי בכל עת מעמוד{" "}
              <Link href="/home" className="font-semibold text-violet-800 underline-offset-2 hover:underline">
                האזור שלי
              </Link>
              , או בהודעה אלינו כמפורט בעמוד{" "}
              <Link href="/cancel" className="font-semibold text-violet-800 underline underline-offset-2">
                ביטול עסקה
              </Link>
              . בביטול מהאזור שלי לא יתבצע חיוב נוסף, והגישה למסלול תסתיים בתום
              התקופה ששולמה. ביטול בהודעה נכנס לתוקף בתוך 3 ימי עסקים לכל היותר,
              ולא יתבצע חיוב אחרי מועד זה. אם יש תשלום באיחור על התקופה הנוכחית, Paddle עשוי להמשיך לנסות לגבות אותו עד סוף התקופה.
            </p>
            <p>
              מחיקת החשבון מבטלת מנוי פעיל מיד, והדוחות השמורים נמחקים. אין החזר
              אוטומטי על יתרת התקופה, ואפשר לבקש החזר לפי מדיניות זו. החזר מלא
              ומאושר על תקופת החיוב שבה התבקש מסיים את המנוי מיד.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">החזרים</h2>
            <ul className="list-disc space-y-2 pr-5">
              <li>
                <strong>30 ימים</strong> לאחר הרכישה: ניתן לבקש החזר מלא אם
                השירות לא עמד בציפיות.
              </li>
              <li>
                <strong>ביטול בתוך 14 ימים לפי חוק הגנת הצרכן:</strong> בעסקה
                שנעשתה באתר אפשר לבטל בתוך 14 ימים מיום העסקה, או מיום קבלת
                פרטי העסקה בכתב, לפי המאוחר, בתנאים הקבועים בחוק. אנשים עם
                מוגבלות, מי שמלאו להם 65 ועולים חדשים יכולים לבטל בתוך 4 חודשים,
                אם ההתקשרות כללה שיחה איתנו. החוק מתיר לגבות דמי ביטול של עד 5%
                או 100 ₪, לפי הנמוך, אבל בהחזר לפי מדיניות 30 הימים לא ייגבו
                דמי ביטול. מדיניות 30 הימים באה להוסיף על זכויות החוק, ולא לצמצם
                אותן.
              </li>
              <li>
                <strong>לאחר מכן:</strong> ככלל אין החזר יחסי על תקופה שכבר
                שולמה, אלא אם החוק מחייב או במקרים חריגים, כגון תקלה מתמשכת
                מצדנו או חיוב כפול.
              </li>
              <li>
                בקשות החזר עבור תשלומים דרך Paddle מטופלות דרך{" "}
                <a
                  href="https://paddle.net"
                  className="font-semibold text-violet-800 underline-offset-2 hover:underline"
                  dir="ltr"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  paddle.net
                  <span className="sr-only"> (נפתח בחלון חדש)</span>
                </a>{" "}
                ו/או באמצעות פנייה אלינו. זמן העיבוד תלוי גם בבנק.
              </li>
            </ul>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              שינויי מסלול
            </h2>
            <p>
              שדרוג או הורדה בין המסלול הבסיסי למסלול המקצועי מתבצעים בעמוד{" "}
              <Link href="/home" className="font-semibold text-violet-800 underline-offset-2 hover:underline">
                האזור שלי
              </Link>
              . לפני האישור מוצג החיוב או הזיכוי היחסי על יתרת התקופה
              הנוכחית. מסלול ארגוני אינו מוחלף במסך הזה. שינוי מחיר למנויים
              קיימים, אם יהיה, יודע מראש בהתאם לתנאי המנוי ולדין החל.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">יצירת קשר</h2>
            <p>
              לבקשת ביטול או החזר
              {site.email ? (
                <>
                  {" "}
                  אפשר לפנות ל־{" "}
                  <a
                    href={`mailto:${site.email}?subject=${encodeURIComponent("בקשת ביטול או החזר, דוח הדרכה")}`}
                    className="font-semibold text-violet-800 underline-offset-2 hover:underline"
                    dir="ltr"
                  >
                    {site.email}
                  </a>
                </>
              ) : (
                " אפשר לפנות אלינו דרך פרטי הקשר שבאתר"
              )}
              {site.phone ? (
                <>
                  {" "}
                  או בטלפון{" "}
                  <a
                    href={`tel:${site.phone.replace(/-/g, "")}`}
                    className="font-semibold text-violet-800 underline-offset-2 hover:underline"
                    dir="ltr"
                  >
                    {site.phone}
                  </a>
                </>
              ) : null}
              . פירוט המסלולים נמצא ב־
              <Link href="/prices" className="font-semibold text-violet-800 underline-offset-2 hover:underline">
                מחירון
              </Link>
              .
            </p>

            <p className="pt-2 text-sm text-slate-600">
              עדכון אחרון: 26 בדצמבר 2026. מדיניות זו עשויה להתעדכן; הנוסח
              באתר הוא הקובע, בכפוף לדין.
            </p>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
