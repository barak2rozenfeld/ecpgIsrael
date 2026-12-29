import ReportDocument from "@/components/ReportDocument";
import { emptyReportForm } from "@/lib/report-form";

const sample = {
  ...emptyReportForm(),
  kindergartenName: "מעון הדקל (שם בדוי)",
  kindergartenAddress: "רחוב לדוגמה 1, עיר לדוגמה",
  kindergartenSymbol: "000000",
  authority: "רשות לדוגמה",
  reportDate: "12.11.2026",
  instructorName: "שם המדריכה או המדריך",
  managerDuringWork: "ליווי בקבלת ההורים בבוקר.",
  managerReflective: "שיחה על חלוקת תפקידים בצוות.",
  managerOperational: "לעדכן את לוח התורנויות.",
  managerStaff: "רותם (שם בדוי)",
  toddlersStaff: "נועה, שירה (שמות בדויים)",
  oldersStaff: "מאיה, תמר (שמות בדויים)",
  toddlersDuringWork: "תיווך במעברים בין משחק לארוחה.",
  toddlersReflective: "מה עזר לילדים להצטרף, ומה הקשה.",
  toddlersOperational: "להכין סל חפצים למעבר.",
  oldersDuringWork: "הרחבת שיח סביב פינת הבנייה.",
  oldersReflective: "שאלות פתוחות לעומת שאלות סגורות.",
  oldersOperational: "להקים פינת בחירה עם שלוש אפשרויות.",
  notes: "בביקור הבא: לבדוק איך פינת הבחירה עובדת.",
};

/** The same layout as the real PDF, with invented details. */
export default function SampleReport() {
  return (
    <details className="mx-auto max-w-4xl rounded-3xl border border-violet-100 bg-white/90 p-5 shadow-lg">
      <summary className="cursor-pointer text-center text-lg font-bold text-violet-800">
        צפייה בדוח לדוגמה
      </summary>
      <p className="mt-2 text-center text-sm text-slate-600">
        כל הפרטים בדוגמה בדויים. במסך קטן אפשר להגדיל בשתי אצבעות.
      </p>
      <div
        className="mt-4 overflow-x-auto rounded-2xl border border-slate-200"
        tabIndex={0}
        role="region"
        aria-label="דוח לדוגמה"
      >
        {/* The page is shrunk to the screen, so the whole report is seen at once. */}
        <div className="mx-auto w-[800px] [zoom:0.35] min-[420px]:[zoom:0.43] sm:[zoom:0.68] md:[zoom:0.84] lg:[zoom:1]">
          <ReportDocument form={sample} />
        </div>
      </div>
    </details>
  );
}
