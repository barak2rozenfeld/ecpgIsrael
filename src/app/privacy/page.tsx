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
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-14">
        <article className="rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-xl shadow-violet-900/5 backdrop-blur sm:p-10">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            מדיניות פרטיות
          </h1>
          <div className="mt-6 space-y-5 text-[15px] leading-7 text-slate-700">
            <p>
              מדיניות זו מסבירה איזה מידע נאסף באתר {site.name}, למה הוא
              משמש, עם מי הוא עשוי להיות משותף, ומהן הזכויות לפי חוק
              הגנת הפרטיות, התשמ״א-1981. השימוש בשירות מהווה הסכמה למדיניות
              זו, ככל שההסכמה נדרשת לפי הדין.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              איזה מידע נאסף
            </h2>
            <ul className="list-disc space-y-2 pr-5">
              <li>
                <strong>תוכן הדוחות:</strong> פרטי המעון, שמות הצוות ותוכן
                ההדרכה. הפקת ה־PDF מתבצעת בדפדפן. במסלול מקצועי ובמסלול ארגוני
                הדוח נשמר אוטומטית באתר, כדי לחזור אליו ולהמשיך מביקור קודם.
                במסלול בסיסי הדוח אינו נשמר אצלנו.
                במסלול ארגוני, מי שמנהל את הארגון יכול לראות סיכום של דוחות הצוות ולפתוח אותם לקריאה.
              </li>
              <li>
                <strong>מעונות קודמים:</strong> במסלול מקצועי ובמסלול ארגוני
                נשמרים גם שם המעון, סמל המעון והרשות, כדי לבחור מעון קיים
                ביצירת דוח חדש.
              </li>
              <li>
                <strong>פרטי חשבון:</strong> שם, אימייל וסיסמה, לצורך הרשמה
                והתחברות לאזור יצירת הדוח.
              </li>
              <li>
                <strong>הילי הבוטית:</strong> במסלול מקצועי, במסלול ארגוני
                ולמנהל האתר אפשר לשלוח הודעה או הקלטה למילוי טיוטת דוח.
                התוכן נשלח לשרת האתר ולספק בינה מלאכותית לצורך מילוי הטיוטה
                בלבד. ההקלטה נמחקת אחרי התמלול, ואינה נשמרת באתר.
                נשמר סיכום שימוש חודשי לניהול התקרה, בלי קובץ האודיו.
              </li>
              <li>
                <strong>נתוני שימוש טכניים</strong> בסיסיים, ככל שנדרשים
                לתפעול, לאבטחה ולמניעת שימוש לרעה.
              </li>
              <li>
                <strong>פרטי פנייה</strong> שנמסרים במייל, בטלפון או בוואטסאפ,
                לרבות פניות בנושא נגישות, ארגון או חיוב.
              </li>
            </ul>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              מטרות השימוש
            </h2>
            <p>
              המידע משמש להפעלת השירות: יצירת הדוחות, ניהול חשבון ומנוי,
              מענה לפניות, אבטחה ושיפור הכלי. איננו מוכרים מידע אישי לצדדים
              שלישיים לצורכי שיווק.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              שמירה ואבטחה
            </h2>
            <p>
              פרטי החשבון והדוחות השמורים נשמרים כל עוד החשבון פעיל, או עד
              שמבקשים מחיקה, אלא אם הדין מחייב שמירה ארוכה יותר. אפשר למחוק
              את החשבון מעמוד האזור שלי. אנו נוקטים אמצעים סבירים להגנה על
              המידע, אך אין מערכת חסינה לחלוטין.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              שיתוף עם ספקי שירות
            </h2>
            <p>
              מידע נחוץ עשוי להיות מעובד אצל ספקי תשתית, ובהם שירות ההתחברות
              והאחסון. פרטי החיוב מעובדים גם אצל Paddle.com כ־Merchant of
              Record, לרבות חשבוניות ותמיכה בתשלומים. כשמשתמשים בהילי, תוכן
              ההודעה או התמלול מעובד גם אצל ספק הבינה המלאכותית, כברירת מחדל
              OpenAI, לצורך מילוי הטיוטה בלבד. ספקים אלה מעבדים מידע
              לצורך מתן השירות בלבד.
              הזמנה לארגון עשויה להישלח גם במייל דרך שירות ההתחברות.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              יצירת ה־PDF והשיתוף
            </h2>
            <p>
              הפקת ה־PDF מתבצעת מקומית בדפדפן. השיתוף בוואטסאפ מתבצע ביוזמת מי שממלא את הדוח
              ובבחירה של אותו אדם, ואנו איננו צד להעברת הקובץ. האחריות לשיתוף מידע של
              ילדים, צוות או משפחות חלה על מי שממלא ומשתף את הדוח.
            </p>

              <h2 className="pt-2 text-xl font-bold text-slate-900">הזכויות</h2>
            <p>
              לפי חוק הגנת הפרטיות, אפשר לבקש לעיין במידע שנשמר,
              לתקן מידע שאינו נכון, ולבקש מחיקה או הגבלת שימוש, בכפוף לדין.
              {site.email ? (
                <>
                  {" "}
                  לפנייה בנושא פרטיות אפשר לכתוב ל־{" "}
                  <a
                    href={`mailto:${site.email}?subject=${encodeURIComponent("פנייה בנושא פרטיות, דוח הדרכה")}`}
                    className="font-semibold text-violet-800 underline-offset-2 hover:underline"
                    dir="ltr"
                  >
                    {site.email}
                  </a>
                </>
              ) : null}
              .
            </p>

            <p className="pt-2 text-sm text-slate-600">
              מדיניות זו עשויה להתעדכן. עדכון אחרון: 24 בדצמבר 2026.
            </p>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
