import type { Metadata } from "next";
import Link from "next/link";
import Background from "@/components/Background";
import CancellationRule from "@/components/CancellationRule";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { site, whatsappLink } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/cancel" },
  title: "ביטול עסקה",
  description: `איך מבטלים מנוי או עסקה בשירות ${site.name}.`,
};

const NOTICE = [
  "שלום,",
  "אני רוצה לבטל את המנוי שלי.",
  "",
  "שם מלא:",
  "האימייל של החשבון:",
  "תאריך הרכישה, אם ידוע:",
].join("\n");

const emailHref = `mailto:${site.email}?subject=${encodeURIComponent(
  "הודעת ביטול עסקה, דוח הדרכה"
)}&body=${encodeURIComponent(NOTICE)}`;

const link = "font-semibold text-violet-800 underline underline-offset-2";

export default function CancelPage() {
  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-14">
        <article className="rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-xl shadow-violet-900/5 backdrop-blur sm:p-10">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">ביטול עסקה</h1>
          <div className="mt-6 space-y-5 text-[15px] leading-7 text-slate-700">
            <CancellationRule />
            <p>אפשר לבטל את המנוי בכל עת, בלי לתת סיבה, באחת מהדרכים האלה:</p>
            <ul className="list-disc space-y-3 pe-0 ps-5">
              <li>
                <strong>מהחשבון:</strong> נכנסים ל
                <Link href="/home" className={link}>
                  אזור שלי
                </Link>{" "}
                ובוחרים בביטול המנוי. אם יש תשלום באיחור על התקופה הנוכחית, Paddle עשוי להמשיך לנסות לגבות אותו עד סוף התקופה.
              </li>
              <li>
                <strong>במייל:</strong>{" "}
                <a href={emailHref} className={link}>
                  שליחת הודעת ביטול
                </a>{" "}
                (<span dir="ltr">{site.email}</span>)
              </li>
              {whatsappLink ? (
                <li>
                  <strong>בוואטסאפ:</strong>{" "}
                  <a
                    href={`${whatsappLink}?text=${encodeURIComponent(NOTICE)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={link}
                  >
                    שליחת הודעת ביטול<span className="sr-only"> (נפתח בחלון חדש)</span>
                  </a>
                </li>
              ) : null}
              {site.phone ? (
                <li>
                  <strong>בטלפון:</strong>{" "}
                  <a href={`tel:${site.phone.replace(/-/g, "")}`} className={link} dir="ltr">
                    {site.phone}
                  </a>
                </li>
              ) : null}
            </ul>
            <p>
              בהודעה כדאי לכתוב שם מלא ואת האימייל של החשבון, כדי שנמצא את המנוי. ביטול
              שנשלח בהודעה נכנס לתוקף בתוך 3 ימי עסקים לכל היותר, לפי חוק הגנת הצרכן, ואחרי
              מועד זה לא יהיה חיוב נוסף. אם נגבה תשלום אחרי המועד, הוא יוחזר. אישור על קבלת
              הביטול יישלח בחזרה.
            </p>
            <p>
              על זכות הביטול בתוך 14 ימים ועל החזר כספי אפשר לקרוא ב
              <Link href="/refunds" className={link}>
                מדיניות ההחזרים והביטולים
              </Link>
              . חיובים דרך Paddle אפשר לבדוק גם ב־
              <a
                href="https://paddle.net"
                target="_blank"
                rel="noopener noreferrer"
                className={link}
                dir="ltr"
              >
                paddle.net
                <span className="sr-only"> (נפתח בחלון חדש)</span>
              </a>
              .
            </p>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
