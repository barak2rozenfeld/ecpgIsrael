import Link from "next/link";

/** Shown before the first message or recording: what leaves the site. */
export default function HiliNotice({
  claude,
  onAccept,
}: {
  /** The chat runs on Anthropic. */
  claude: boolean;
  onAccept: () => void;
}) {
  return (
    <div className="max-h-[60%] overflow-y-auto border-t border-violet-100 bg-white px-4 py-3 text-sm text-slate-800">
      <h3 className="font-extrabold text-slate-900">לפני השימוש הראשון בהילי</h3>
      <p className="mt-1">
        {claude
          ? "כדי לענות, הילי שולחת לספק הבינה המלאכותית Anthropic, שנמצא מחוץ לישראל:"
          : "כדי לענות, הילי שולחת לספק הבינה המלאכותית OpenAI, שנמצא מחוץ לישראל:"}
      </p>
      <ul className="mt-1 list-disc space-y-0.5 ps-5">
        <li>ההודעה שנכתבה.</li>
        <li>השדות שכבר מולאו בדוח הפתוח, כולל שמות הצוות וההערות.</li>
        <li>רשימת הדוחות השמורים בחשבון: שם המעון, ממלא הדוח והתאריך.</li>
        <li>השם שרשום בחשבון.</li>
      </ul>
      <p className="mt-1">
        כפתור המיקרופון משתמש בתמלול של הדפדפן, ובזמן הדיבור הקול עשוי להישלח ליצרן הדפדפן או המכשיר,
        למשל Google או Apple. אין להזכיר שמות ילדים, מספרי זהות או מידע רפואי. פרטים נוספים ב
        <Link href="/privacy" className="font-semibold text-violet-800 underline">
          מדיניות הפרטיות
        </Link>
        .
      </p>
      <button
        id="hili-notice-accept"
        type="button"
        onClick={onAccept}
        className="mt-2 w-full rounded-xl bg-violet-800 px-4 py-2.5 font-bold text-white"
      >
        הבנתי, אפשר להתחיל
      </button>
    </div>
  );
}
