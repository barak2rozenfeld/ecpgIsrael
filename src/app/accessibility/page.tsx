import type { Metadata } from "next";
import Background from "@/components/Background";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { site, whatsappLink, hasContact } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/accessibility" },
  title: "הצהרת נגישות",
  description: `הצהרת הנגישות של ${site.name}.`,
};

export default function AccessibilityPage() {
  return (
    <>
      <Background />
      <Navbar />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-5 py-14">
        <article className="rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-xl shadow-violet-900/5 backdrop-blur sm:p-10">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            הצהרת נגישות
          </h1>
          <div className="mt-6 space-y-5 text-[15px] leading-7 text-slate-700">
            <p>
              אנו רואים חשיבות רבה במתן שירות שוויוני לכל מי שמשתמש באתר{" "}
              {site.name}. האתר הוא שירות מקוון למילוי דוח הדרכה, והנגשתו
              נועדה לאפשר שימוש עצמאי גם לאנשים עם מוגבלות.
            </p>
            <p>
              ההנגשה נעשית בהתאם לחוק שוויון זכויות לאנשים עם מוגבלות,
              התשנ״ח-1998, לתקנות שוויון זכויות לאנשים עם מוגבלות (התאמות
              נגישות לשירות), התשע״ג-2013, ולתקן הישראלי ת״י 5568 המבוסס על
              הנחיות WCAG 2.0 ברמה AA. ככל האפשר אנו פועלים גם לפי WCAG 2.1
              ברמה AA.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              רמת הנגישות באתר
            </h2>
            <p>
              האתר נבדק בדצמבר 2026 מול דרישות התקן, ותוקנו בו ליקויים
              בניווט, בטפסים, בניגודיות ובמבנה העמודים. ההנגשה חלה על דפי
              האתר, על טופס הדוח ועל דפי ההסבר המשפטיים.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              תפריט הנגישות
            </h2>
            <p>
              כפתור בפינת המסך פותח תפריט נגישות: הגדלת טקסט והקטנתו, ניגודיות
              גבוהה, גווני אפור, הדגשת קישורים בקו תחתון, ריווח טקסט לקריאה
              נוחה, ועצירת אנימציות. הקוד של התפריט נכתב ונבדק באתר הזה, ולא
              נטען מכתובת חיצונית. ההעדפה נשמרת רק בדפדפן של מי שמשתמש, ולא
              נשלחת לשום שרת. התפריט עוזר לשימוש נוח יותר, אך אינו מחליף
              תיקון בנגישות של הדף עצמו, ואינו מבטיח עמידה בתקן ת״י 5568 או
              ב־WCAG בפני עצמו.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              מה הונגש באתר
            </h2>
            <ul className="list-disc space-y-2 pr-5">
              <li>שפת העמוד מוגדרת כעברית, והאתר פועל מימין לשמאל.</li>
              <li>קישור בראש כל עמוד לדלג ישר לתוכן הראשי.</li>
              <li>ניווט במקלדת, כולל סימון ברור של הרכיב שבמיקוד.</li>
              <li>כותרות, אזורי ניווט ותוכן ראשי במבנה סמנטי.</li>
              <li>תוויות לשדות בטפסים, סימון שדות חובה והודעות שגיאה שמוקראות.</li>
              <li>ניגודיות צבעים של טקסט, כפתורים ומסגרות שדות לפי דרישות התקן.</li>
              <li>קו תחתון לקישורים שבתוך טקסט.</li>
              <li>הודעות בשדות הטפסים בעברית.</li>
              <li>בחלון של הילי, הודעות חדשות מוקראות בקורא מסך והמיקוד נשאר במקומו.</li>
              <li>אפשרות להגדיל את תצוגת הדפדפן בלי לחסום את השימוש.</li>
              <li>כיבוד העדפה להפחתת אנימציות.</li>
              <li>
                תצוגת טקסט של דוח ההדרכה, לקריאה ולהדפסה, בנוסף לקובץ ה־PDF
                המעוצב.
              </li>
              <li>הורדת הדוח כקובץ Word עם טקסט מלא, מימין לשמאל, שאפשר לקרוא ולערוך.</li>
            </ul>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              מגבלות ידועות
            </h2>
            <ul className="list-disc space-y-2 pr-5">
              <li>
                קובץ ה־PDF המעוצב נוצר כתמונה של הדוח. הוא נוח לשיתוף, אבל
                אינו קובץ טקסט נגיש במלואו. לקריאה נגישה אפשר להוריד את קובץ
                ה־Word, להשתמש בתצוגת הטקסט שבטופס, או לבקש מאיתנו סיוע.
              </li>
              <li>
                שיתוף בוואטסאפ תלוי גם באפליקציה או בשירות חיצוני, שאינם
                בשליטת האתר. במכשיר שתומך בשיתוף קבצים אפשר לשתף את קובץ
                ה־PDF. במחשב הקובץ יורד, ונפתחת הודעת וואטסאפ שאפשר לצרף
                אליה את הקובץ.
              </li>
              <li>
                דף התשלום מחובר דרך Paddle. הנגישות ושפת הממשק של הקופה
                תלויות גם בספק התשלומים ובשפת הדפדפן.
              </li>
              <li>
                באישור התנאים, בפתיחת החשבון, ובתשלום בקישור כשעוד אין אישור
                רשום, נדרשת גם חתימה בעכבר או באצבע, שאינה נגישה במלואה למי שמשתמש רק במקלדת או בקורא מסך.
                מי שלא יכול לחתום כך מוזמן לפנות אלינו בפרטי הקשר שבהמשך, ונסייע
                להשלים את ההרשמה או את התשלום בדרך אחרת.
              </li>
              <li>
                סרטוני ההדרכה באתר, בדף הבית, בהרשמה ובאזור שלי, מוצגים בנגן
                וידאו עם כפתורי הפעלה שפועלים במקלדת, אך עדיין בלי כתוביות או
                תמלול כתוב. מי שזקוק לתמלול מוזמן לפנות אלינו בפרטי הקשר
                שבהמשך.
              </li>
            </ul>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              דרכי פנייה בנושא נגישות
            </h2>
            <p>
              אם יש קושי בנגישות, או הצעה לשיפור, אפשר לפנות אלינו. נפעל
              לטפל בפנייה בהקדם, ובדרך כלל בתוך עד 7 ימי עסקים. אם נדרשת
              התאמה כדי להשתמש בשירות, נשתדל לתת מענה חלופי סביר.
            </p>
            {hasContact ? (
              <ul className="space-y-1.5">
                {site.email && (
                  <li>
                    דוא״ל לפניות נגישות:{" "}
                    <a
                      href={`mailto:${site.email}?subject=${encodeURIComponent("פנייה בנושא נגישות, דוח הדרכה")}`}
                      className="font-semibold text-violet-800 underline-offset-2 hover:underline"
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
                      className="font-semibold text-violet-800 underline-offset-2 hover:underline"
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
                      className="font-semibold text-violet-800 underline-offset-2 hover:underline"
                    >
                      שליחת הודעה
                      <span className="sr-only"> (נפתח בחלון חדש)</span>
                    </a>
                  </li>
                )}
              </ul>
            ) : (
              <p className="font-semibold text-slate-700">
                פרטי יצירת הקשר יעודכנו בקרוב.
              </p>
            )}
            <p>
              בפנייה כדאי לציין את העמוד, את הפעולה שבוצעה, ואת סוג
              הטכנולוגיה המסייעת אם נעשה בה שימוש.
            </p>

            <h2 className="pt-2 text-xl font-bold text-slate-900">
              הסדרי נגישות נוספים
            </h2>
            <p>
              השירות ניתן באתר אינטרנט. אין קבלת קהל במשרד לצורך מילוי הדוח.
              אם יידרש שירות פנים אל פנים, יינתן מידע על הסדרי הנגישות במקום
              לפני המפגש.
            </p>

            <p className="pt-2 text-sm text-slate-600">
              הצהרה זו עודכנה לאחרונה ב־30 בדצמבר 2026, לאחר בדיקת נגישות של
              האתר. היא מתעדכנת כשיש שינוי בשירות או לאחר טיפול בפנייה.
            </p>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
