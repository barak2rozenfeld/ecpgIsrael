import Link from "next/link";

const link = "font-semibold text-violet-800 underline underline-offset-2";

const QUESTIONS: { q: string; a: React.ReactNode }[] = [
  {
    q: "מה ההבדל בין המסלול הבסיסי למקצועי?",
    a: "בבסיסי ממלאים דוח, מורידים PDF ומשתפים בוואטסאפ, והדוח לא נשמר באתר. במקצועי הדוחות נשמרים, אפשר להמשיך מביקור קודם, להוסיף מיתוג אישי ולהיעזר בהילי.",
  },
  {
    q: "מה הילי עושה, ויש לה מגבלה?",
    a: "אפשר לכתוב או להקליט עד 8 דקות על הביקור, והילי ממלאת טיוטה. צריך לבדוק ולאשר אותה. בכל חודש אפשר להשתמש בהילי בעד 40 דוחות, 320 דקות הקלטה ו־1,200 הודעות.",
  },
  {
    q: "מה קורה עם המידע?",
    a: (
      <>
        כשמשתמשים בהילי, ההודעה או ההקלטה נשלחות לספק בינה מלאכותית מחוץ לישראל. אין
        להזכיר שמות ילדים או מידע רפואי. כל הפרטים ב
        <Link href="/privacy" className={link}>
          מדיניות הפרטיות
        </Link>
        .
      </>
    ),
  },
  {
    q: "אפשר לבטל?",
    a: (
      <>
        כן, בכל עת מהאזור שלי או בעמוד{" "}
        <Link href="/cancel" className={link}>
          ביטול עסקה
        </Link>
        . בתוך 30 ימים מהרכישה אפשר לבקש החזר מלא אם השירות לא עמד בציפיות.
      </>
    ),
  },
  {
    q: "צריך להתקין משהו?",
    a: "לא. האתר עובד בדפדפן, בטלפון ובמחשב. שיתוף הקובץ עצמו בוואטסאפ תלוי במכשיר: בחלק מהמחשבים הקובץ יורד, ומצרפים אותו להודעה.",
  },
];

export default function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-5 py-10">
      <h2 className="text-center text-3xl font-extrabold tracking-tight text-slate-900">
        שאלות נפוצות
      </h2>
      <div className="mt-8 space-y-3">
        {QUESTIONS.map((item) => (
          <details
            key={item.q}
            className="rounded-2xl border border-violet-100 bg-white/90 px-5 py-4 shadow-sm"
          >
            <summary className="cursor-pointer text-base font-bold text-slate-900">
              {item.q}
            </summary>
            <p className="mt-2 text-sm leading-7 text-slate-700">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
