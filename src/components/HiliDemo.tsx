const ROWS = [
  {
    label: "פעוטות",
    bg: "bg-emerald-50",
    text: "תיווך במעברים, שיחה קצרה עם הצוות אחרי הארוחה.",
  },
  {
    label: "בוגרים",
    bg: "bg-amber-50",
    text: "משימה לביקור הבא: להכין פינת בחירה עם שלוש אפשרויות.",
  },
];

/** A still example of what Hili does: a message in, filled report rows out. */
export default function HiliDemo() {
  return (
    <figure className="rounded-[2rem] border border-white/80 bg-white/90 p-5 shadow-2xl shadow-violet-900/10 backdrop-blur sm:p-6">
      <figcaption className="text-xs font-bold text-violet-700">
        דוגמה להמחשה: כך הילי ממלאת טיוטה
      </figcaption>

      <p className="mt-4 ms-auto max-w-[90%] rounded-2xl rounded-ee-md bg-violet-800 px-4 py-3 text-sm leading-6 text-white">
        <span className="sr-only">ההודעה שנשלחה: </span>
        הייתי במעון הדקל. בפעוטות עבדנו על תיווך במעברים, והייתה שיחה קצרה עם הצוות אחרי הארוחה. בבוגרים סיכמנו משימה לביקור הבא: להכין פינת בחירה עם שלוש אפשרויות.
      </p>
      <p className="mt-3 max-w-[90%] rounded-2xl rounded-es-md bg-slate-100 px-4 py-3 text-sm leading-6 text-slate-800">
        <span className="sr-only">התשובה של הילי: </span>
        מילאתי את שתי השורות. כדאי לעבור עליהן לפני שליחה.
      </p>

      <ul className="mt-4 space-y-2">
        {ROWS.map((row) => (
          <li key={row.label} className={`rounded-xl px-3 py-2.5 text-sm ${row.bg}`}>
            <strong className="text-slate-900">{row.label}: </strong>
            <span className="text-slate-700">{row.text}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-slate-600">
        הילי זמינה במסלול המקצועי ובמסלול הארגוני. את הטיוטה בודקים ומאשרים לפני הפקת הדוח.
      </p>
    </figure>
  );
}
