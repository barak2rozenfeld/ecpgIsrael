import type { Metadata } from "next";
import Link from "next/link";
import CancellationRule from "@/components/CancellationRule";
import Background from "@/components/Background";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { site } from "@/lib/site";
import { usesClaude } from "@/lib/hili-claude";

export const metadata: Metadata = {
  alternates: { canonical: "/terms" },
  title: "תנאי שימוש",
  description: `תנאי השימוש בשירות ${site.name}.`,
};

export default function TermsPage() {
  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-14">
        <article className="rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-xl shadow-violet-900/5 backdrop-blur sm:p-10">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            תנאי שימוש
          </h1>
          <div className="mt-6 space-y-5 text-[15px] leading-7 text-slate-700">
            <p>
              אלה תנאי השימוש של {site.name}. יש לאשר את התנאים, את מדיניות
              הפרטיות ואת מדיניות ההחזרים פעם אחת, בפתיחת החשבון ולפני התשלום. בלי האישור אי אפשר
              להשלים הרשמה או לפתוח את הקופה. מי שמשלמים בקישור תשלום בלי חשבון
              מאשרים לפני הקופה, ופעם נוספת בפתיחת החשבון. השימוש באתר כפוף לתנאים אלה. אם אין
              הסכמה לתנאים, יש להימנע משימוש בשירות.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              מהו השירות
            </h2>
            <p>
              {site.description} השירות מיועד למדריכות ולמדריכים חינוכיים ולצוותי
              הגיל הרך, ומאפשר מילוי טופס דוח, הפקת קובץ PDF או Word, שיתוף בוואטסאפ ושליחת קובץ ה־PDF במייל.
              אפשר לשלוח עד 20 דוחות במייל ביממה מכל חשבון.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">חשבון</h2>
            <p>
              השירות מיועד למי שמלאו להם 18. יצירת דוח דורשת חשבון ומנוי פעיל, או שיוך לארגון אחרי הזמנה.
              בהרשמה מאמתים את האימייל בקוד שנשלח אליו, וממלאים שם מלא וסיסמה. אפשר להיכנס לחשבון עם סיסמה, או עם קוד שנשלח לאימייל, ולכן יש לשמור גם על הגישה לתיבת האימייל. טלפון אפשר להוסיף באזור שלי. האישור לתנאים ולמדיניות הפרטיות נשמר בחשבון, כולל מועד וגרסת
              המסמכים. חשבון שאין בו אישור רשום יתבקש לאשר לפני מילוי דוח. דיוור שיווקי נשלח רק אם ניתנה הסכמה נפרדת בהרשמה,
              ואפשר לבטל אותה באזור שלי, בקישור ההסרה או בפנייה. האחריות לשמירת פרטי ההתחברות ולדיוק
              המידע שמוזן בדוחות חלה על מי שמחזיק בחשבון. אין להשתמש בשירות
              באופן לא חוקי או לפגוע באבטחת המערכת.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">מנויים ותשלום</h2>
            <p>
              כל המסלולים באתר הם מנוי חודשי. המחירים והיקף כל מסלול מוצגים בדף{" "}
              <Link href="/prices" className="font-semibold text-violet-800 underline-offset-2 hover:underline">
                המחירון
              </Link>
              . מסלול ארגוני נסגר בפנייה ישירה, ולא בהרשמה עצמית. אחרי פתיחת
              הארגון אפשר להזמין צוות, וחברי הצוות נרשמים עם האימייל שהוזמן.
              הצטרפות לארגון לא מבטלת מנוי אישי פעיל, והוא ממשיך להתחייב עד שמבטלים אותו באזור שלי.
              קוד קופון מוזן בקופה של Paddle, וחל רק על המסלול והתקופה של אותו קוד. במסלול אישי
              פותחים חשבון לפני התשלום, והמנוי נרשם על אימייל החשבון. שדרוג או הורדת מסלול אישי מתבצעים באזור שלי.
            </p>
            <p>
              המנוי מתחדש אוטומטית בכל חודש ומחויב באמצעי התשלום שנבחר, עד לביטול.
              אפשר לבטל בכל עת מהאזור שלי או בעמוד{" "}
              <Link href="/cancel" className="font-semibold text-violet-800 underline underline-offset-2">
                ביטול עסקה
              </Link>
              . אחרי כל חיוב Paddle שולח למייל אישור וחשבונית. במסלול מקצועי ובמסלול
              ארגוני השימוש בהילי מוגבל בכל חודש לעד 40 דוחות ו־1,200 הודעות לכל
              חשבון. יש גם תקרה חודשית כללית לכל האתר. מעבר לתקרה אפשר להמשיך למלא בטופס הידני.
            </p>
            <CancellationRule />
            <p>
              תהליך ההזמנה מתבצע באמצעות המשווק המקוון
              Paddle.com. Paddle.com הוא ה־Merchant of Record לכל ההזמנות,
              מספק מענה לפניות שירות לקוחות ומטפל בהחזרים על תשלומים שעברו
              דרכו.
            </p>
            <p lang="en" dir="ltr" className="rounded-xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700">
              Our order process is conducted by our online reseller Paddle.com.
              Paddle.com is the Merchant of Record for all our orders. Paddle
              provides all customer service inquiries and handles returns.
            </p>
            <p>
              פירוט על ביטולים והחזרים נמצא ב־
              <Link href="/refunds" className="font-semibold text-violet-800 underline-offset-2 hover:underline">
                מדיניות ההחזרים
              </Link>
              . אין במדיניות זו כדי לגרוע מזכויות לפי חוק הגנת הצרכן.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">תוכן הדוחות</h2>
            <p>
              התוכן שמוזן בדוחות שייך למי שמחזיק בחשבון. האחריות לוודא שאין בו
              מידע שאסור לפרסם או לשתף חלה על מי שממלא את הדוח. השיתוף בוואטסאפ והשליחה במייל
              נעשים ביוזמת מי שמשתמש בשירות ובהתאם לדין החל על מידע של קטינים וצוות. שולחים דוח
              במייל רק למי שמותר להם לקבל אותו, ואין להשתמש בשליחה להודעות שאינן דוח הדרכה.
              במסלול ארגוני, מי שמנהל את הארגון יכול לראות סיכום של דוחות הצוות
              ולפתוח אותם לקריאה. זה חל על דוחות שנוצרו אחרי ההצטרפות לארגון. דוחות
              שנוצרו לפני ההצטרפות נשארים פרטיים. מי שמנהל את הארגון רואה גם את השם, האימייל ומספר
              הדוחות של כל חברה וחבר בצוות, וחברי הצוות רואים את שמות הצוות. דוחות שנוצרו בזמן
              השיוך לארגון נשארים גלויים למי שמנהל את הארגון גם אחרי היציאה ממנו, עד שהם נמחקים.
            </p>
            <p>
              הילי העוזרת האישית מופיעה כשיחה עם אווטאר אחרי התחברות, מחוץ לטופס הדוח.
              היא ממלאת טיוטה לפי מה שנכתב או נאמר. היא יכולה גם
              לחפש ולפתוח דוח שמור של אותו חשבון, ולהתחיל דוח חדש.
              היא אינה מחליפה בדיקה אנושית. לפני הורדה, שליחה או הדפסה צריך לבדוק ולאשר את הטופס.
              האחריות לדיוק הדוח ולשיתוף נשארת אצל מי שמפיק ומשתף את הדוח.
            </p>
            <p>
              *ההכתבה בקול תלויה בדפדפן, במכשיר ובהגדרותיהם, ולא בכולם היא זמינה או מדויקת. התמלול נעשה בשירות של
              יצרן הדפדפן או המכשיר, ואיננו מתחייבים לזמינותו או לדיוקו. תמיד אפשר לכתוב, ויש לבדוק את
              הטקסט ואת הדוח לפני השימוש בהם. אין באמור כדי לגרוע מזכויות לפי חוק הגנת הצרכן.
            </p>
            <p>
              השימוש בהילי מהווה הסכמה לכך שההודעות, השדות שמולאו
              בדוח הפתוח כולל שמות הצוות, השם שרשום בחשבון ורשימת הדוחות השמורים של החשבון
              יישלחו לשרת {usesClaude()
                ? "ולספק הבינה המלאכותית Anthropic"
                : "ולספק הבינה המלאכותית OpenAI"}, רק כדי למלא טיוטה, לחפש דוח
              או לפתוח דוח שמור. בשימוש במיקרופון התמלול נעשה בדפדפן, והקול עשוי להישלח ליצרן הדפדפן או המכשיר. לפני השימוש
              הראשון מוצגת בחלון של הילי הודעה על המידע שנשלח.
              האחריות לבדיקה ולאישור נשארת אצל מי שמפיק את הדוח.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">נגישות</h2>
            <p>
              פירוט הנגישות באתר, המגבלות הידועות ודרכי הפנייה נמצאים ב־
              <Link href="/accessibility" className="font-semibold text-violet-800 underline-offset-2 hover:underline">
                הצהרת הנגישות
              </Link>
              .
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">הגבלת אחריות</h2>
            <p>
              השירות מסופק כפי שהוא. איננו מתחייבים לזמינות רציפה ללא תקלות.
              ככל שהחוק מאפשר, האחריות מוגבלת לסכום ששולם עבור השירות בחודש
              שקדם לאירוע הרלוונטי. אין בהגבלה זו כדי לגרוע מאחריות שלא ניתן
              להתנות עליה לפי דין.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">פרטיות</h2>
            <p>
              השימוש במידע אישי מתואר ב־
              <Link href="/privacy" className="font-semibold text-violet-800 underline-offset-2 hover:underline">
                מדיניות הפרטיות
              </Link>
              .
            </p>

            <h2 id="operator" className="scroll-mt-24 pt-2 text-xl font-bold text-slate-900">
              מי מפעיל את השירות
            </h2>
            <p>
              את {site.name} מפעיל אדם פרטי, <span dir="ltr">{site.operatorName}</span>. השירות
              אינו מופעל על ידי חברה או עמותה. המכירה והחיוב נעשים על ידי Paddle.com, שהוא המוכר
              הרשום בעסקה ומנפיק את החשבונית. פרטי הקשר לפניות מופיעים למטה.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">יצירת קשר</h2>
            <p>
              לשאלות בנוגע לתנאים אלה
              {site.email ? (
                <>
                  {" "}
                  אפשר לפנות ל־{" "}
                  <a
                    href={`mailto:${site.email}`}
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
              .
            </p>

            <p className="pt-2 text-sm text-slate-600">
              עדכון אחרון: 2 בינואר 2027. ייתכן שנעדכן תנאים אלה מעת לעת.
              שינוי מהותי יפורסם באתר לפני כניסתו לתוקף, ושינוי לא יחול בדיעבד.
              מי שלא מסכימים לשינוי יכולים לבטל את המנוי.
            </p>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
