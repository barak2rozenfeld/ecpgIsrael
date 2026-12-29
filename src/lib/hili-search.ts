import type { HiliDelivery } from "@/lib/hili-bridge";
import { israelToday, parseReportDate } from "@/lib/report-dates";
import {
  HILI_REVIEW,
  REPORT_COLS,
  REPORT_HEADINGS,
  REPORT_ROWS,
  kindergartenKey,
  type ReportForm,
} from "@/lib/report-form";

/**
 * Understanding a request about saved reports. The model says what is asked
 * for, and the search itself runs here, on the server, over the reports of the
 * signed-in account. The content of those reports is not sent to the model.
 */

export type HiliReportAction =
  | "fill"
  | "search"
  | "open"
  | "new"
  | "continue"
  | "export"
  | "visit";

export type HiliReportCard = {
  id: string;
  kindergartenName: string;
  instructorName: string;
  reportDate: string;
};

export type HiliSearch = {
  kindergarten: string;
  instructor: string;
  /** Dates as YYYY-MM-DD. */
  from: string;
  to: string;
  /** Words to find inside the reports. */
  keywords: string[];
  /** A row key, a column key, "Staff" or "notes". */
  section: string;
  order: "newest" | "oldest";
  /** How many reports. 0 when it was not said. */
  limit: number;
  /** How many reports to skip, for "the one before the last". */
  skip: number;
  /** "How many reports" */
  count: boolean;
  /** A question about what is written in the report. */
  question: boolean;
  /** The report that is open on the screen. */
  current: boolean;
  /** Only drafts of Hili that wait for approval. */
  unapproved: boolean;
};

export function emptySearch(): HiliSearch {
  return {
    kindergarten: "",
    instructor: "",
    from: "",
    to: "",
    keywords: [],
    section: "",
    order: "newest",
    limit: 0,
    skip: 0,
    count: false,
    question: false,
    current: false,
    unapproved: false,
  };
}

/* ---------- Text ---------- */

export function plain(value: string) {
  return value
    .toLowerCase()
    .replace(/\u05be/g, "-").replace(/[\u0591-\u05c7]/g, "")
    .replace(/[״"'`׳]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The message with one spelling of "דוח" and without punctuation. */
export function commandText(value: string) {
  return plain(value)
    .replace(/[\w.%+-]+@[\w.-]+\.\w+/g, " מייל ")
    .replace(/(^|[\s,])([והבלמש]{0,2})דח(?=ות|$|[\s,.?!])/g, "$1$2דוח")
    .replace(/[,;:?!()]+/g, " ")
    .replace(/\.(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function words(value: string) {
  return commandText(value).split(" ").filter(Boolean);
}

/** The word, and the word without Hebrew prefix letters. */
function stems(word: string) {
  const out = [word];
  let rest = word;
  for (let i = 0; i < 3 && rest.length > 3 && /^[והבלמשכ]/.test(rest); i += 1) {
    rest = rest.slice(1);
    out.push(rest);
  }
  return out;
}

function hasWord(text: string, list: string) {
  return new RegExp(`(?:^|\\s)(?:${list})(?=$|\\s)`).test(text);
}

const GENERIC = new Set(
  `הילי היי הי שלום בוקר טוב ערב בבקשה תודה נא אפשר תוכלי תוכל יכולה יכול אתה אני אנחנו לי לנו אותי אלי אליי אליי
  שלי שלנו של את על עם זה זו זאת הזה הזאת אלה אלו אותו אותה אותם כל כולם הכל הכול גם רק עוד אחד אחת כמה איזה איזו איזושהי
  מה מי מתי איפה איך האם יש אין היה היו הייתה היתה להיות שיהיה שיש שאין צריך צריכה צריכים רוצה רוצים רוציתי רציתי מבקש מבקשת
  אשמח מעוניין מעוניינת בא ל לראות להציג להראות לקבל להביא למצוא לחפש לפתוח לתת להוציא לשלוף לשלוח להוריד לשתף להדפיס להפיק
  תני תן תתני תתן תביאי תביא הביאי הבא תראי תראה הראי תציגי תציג הציגי הצג תמצאי תמצא מצאי מצא חפשי חפש תחפשי תחפש חיפוש
  תפתחי תפתח פתחי פתח תשלפי תשלח תשלחי שלחי שלח תורידי תוריד הורידי הורד תשתפי תשתף שתפי שתף תדפיסי תדפיס הדפיסי הדפס
  תוציאי תוציא הוציאי תפיקי תפיק הפיקי תעשי תעשה עשי תכיני תכין הכיני תספרי ספרי תגידי תגיד תסכמי סכמי
  דוח דוחות דוחח דיווח דיווחים ביקור ביקורים הדרכה הדרכות מעון מעונות גן רשימה רשימת היסטוריה ארכיון
  אחרון אחרונה אחרונים אחרונות ראשון ראשונה ראשונים קודם קודמת קודמים קודמות עדכני עדכנית עדכניים חדש חדשה חדשים ישן ישנה ישנים
  הכי ביותר עכשיו כרגע פה כאן שם מערכת חשבון אתר מחשב שמור שמורה שמורים שמורות קיים קיימת קיימים
  עשיתי מילאתי כתבתי רשמתי יצרתי פתחתי שמרתי הכנתי הוצאתי הפקתי ביצעתי ערכתי שלחתי העליתי הזנתי סיימתי דיברתי דיברנו עבדתי עבדנו
  נשמר נשמרו נכתב נכתבו נוצר נוצרו מולא מולאו נעשה נעשו הופק הופקו כתוב כתובה מופיע מופיעה מוזכר מוזכרת
  קובץ קבצים מסמך פורמט וורד ווארד ורד word docx doc pdf פידיאף די אף מייל אימייל מייל דואר אלקטרוני email mail
  וואטסאפ ווטסאפ וואצאפ ווצאפ ואטסאפ ווטסאפ whatsapp הדפסה הורדה שליחה שיתוף הורדת שליחת
  שני שתי שניים שלוש שלושה שלושת ארבע ארבעה ארבעת חמש חמישה חמשת שש שישה שבע שבעה שמונה תשע עשר עשרה
  היום אתמול שלשום שבוע השבוע שבועיים חודש החודש חודשיים שנה השנה שעבר שעברה עבר עברה נוכחי נוכחית תאריך תקופה ימים
  ינואר פברואר מרץ מרס אפריל מאי יוני יולי אוגוסט ספטמבר אוקטובר נובמבר דצמבר
  בנושא נושא לגבי בעניין אודות תוכן מידע נתונים פרטים טיוטה טיוטות אושר אושרו אושרה אישור ממתינים ממתין
  בבקשה בבקשה מספר כמות סך סהכ או אם אבל אז כבר ממש בדיוק סתם משהו דבר דברים`
    .split(/\s+/)
    .filter(Boolean)
);

function isGeneric(word: string) {
  return (
    word.length < 2 ||
    /^[\d./-]+$/.test(word) ||
    /^[מבל]-?[\d./-]+$/.test(word) ||
    stems(word).some((stem) => GENERIC.has(stem))
  );
}

/** The words of a phrase that can narrow a search. */
export function searchWords(value: string) {
  return words(value).filter((word) => !isGeneric(word));
}

function cleanPhrase(value: unknown) {
  if (typeof value !== "string") return "";
  const text = value.trim().slice(0, 120);
  return searchWords(text).length ? text : "";
}

/* ---------- What the model returned ---------- */

const SECTIONS = new Set<string>([
  ...REPORT_ROWS.map((row) => row.key),
  ...REPORT_COLS,
  "Staff",
  "notes",
]);

function isoDate(value: unknown) {
  if (typeof value !== "string") return "";
  const time = parseReportDate(value);
  return time == null || Number.isNaN(time) ? "" : iso(time);
}

function smallInt(value: unknown, max: number) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) && number > 0 ? Math.min(number, max) : 0;
}

export function readSearch(input: unknown): HiliSearch {
  if (!input || typeof input !== "object" || Array.isArray(input)) return emptySearch();
  const raw = input as Record<string, unknown>;
  const keywords = (Array.isArray(raw.keywords) ? raw.keywords : [raw.keywords])
    .map(cleanPhrase)
    .filter(Boolean)
    .slice(0, 8);
  return {
    kindergarten: cleanPhrase(raw.kindergarten),
    instructor: cleanPhrase(raw.instructor),
    from: isoDate(raw.from),
    to: isoDate(raw.to),
    keywords,
    section: typeof raw.section === "string" && SECTIONS.has(raw.section) ? raw.section : "",
    order: raw.order === "oldest" ? "oldest" : "newest",
    limit: smallInt(raw.limit, 20),
    skip: smallInt(raw.skip, 20),
    count: raw.count === true,
    question: raw.question === true,
    current: raw.current === true,
    unapproved: raw.unapproved === true,
  };
}

/* ---------- Dates ---------- */

const DAY = 86_400_000;

function iso(time: number) {
  return new Date(time).toISOString().slice(0, 10);
}

const MONTHS: [string, number][] = [
  ["ינואר", 0], ["פברואר", 1], ["מרץ|מרס", 2], ["אפריל", 3], ["מאי", 4], ["יוני", 5],
  ["יולי", 6], ["אוגוסט", 7], ["ספטמבר", 8], ["אוקטובר", 9], ["נובמבר", 10], ["דצמבר", 11],
];

function monthRange(year: number, month: number) {
  return { from: iso(Date.UTC(year, month, 1)), to: iso(Date.UTC(year, month + 1, 0)) };
}

/** A period that was said in plain words. Weeks in Israel start on Sunday. */
export function periodInMessage(message: string, today: string) {
  const now = parseReportDate(today);
  if (now == null) return null;
  const text = commandText(message);
  const date = new Date(now);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = (time: number) => ({ from: iso(time), to: iso(time) });
  const weekStart = now - date.getUTCDay() * DAY;

  const exact = text.match(/(?<![\d.])(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?![\d])/);
  if (exact && Number(exact[2]) >= 1 && Number(exact[2]) <= 12 && Number(exact[1]) <= 31) {
    const y = exact[3] ? Number(exact[3].length === 2 ? `20${exact[3]}` : exact[3]) : year;
    return day(Date.UTC(y, Number(exact[2]) - 1, Number(exact[1])));
  }
  if (hasWord(text, "[שמ]?שלשום")) return day(now - 2 * DAY);
  if (hasWord(text, "[שמ]{0,2}אתמול")) return day(now - DAY);
  if (hasWord(text, "מהיום|שהיום") || (hasWord(text, "[ש]?היום") && !/(?:להוריד|לשלוח|תשלחי|תורידי)/.test(text))) return day(now);
  if (/(?:שבוע) (?:שעבר|הקודם|האחרון ש)/.test(text)) {
    return { from: iso(weekStart - 7 * DAY), to: iso(weekStart - DAY) };
  }
  if (/שבוע האחרון/.test(text)) return { from: iso(now - 7 * DAY), to: iso(now) };
  if (hasWord(text, "[מ]?השבוע") || /שבוע (?:הזה|הנוכחי)/.test(text)) {
    return { from: iso(weekStart), to: iso(weekStart + 6 * DAY) };
  }
  if (/חודש (?:שעבר|הקודם)/.test(text)) return monthRange(year, month - 1);
  if (/חודש האחרון/.test(text)) return { from: iso(now - 30 * DAY), to: iso(now) };
  if (hasWord(text, "[מ]?החודש") || /חודש (?:הזה|הנוכחי)/.test(text)) return monthRange(year, month);
  if (/שנה שעברה/.test(text)) return { from: `${year - 1}-01-01`, to: `${year - 1}-12-31` };
  for (const [name, index] of MONTHS) {
    const found = text.match(new RegExp(`(?:^|\\s)(?:[מבל]{1,2}|חודש |\\d{1,2} ב?)?(?:${name})(?: (20\\d\\d))?(?=$|\\s)`));
    // "מאי" alone is rare as a name, but it counts only with a prefix or a year.
    if (!found) continue;
    if (index === 4 && found[0].trim() === "מאי") continue;
    const y = found[1] ? Number(found[1]) : index > month ? year - 1 : year;
    const dayOfMonth = found[0].trim().match(/^(\d{1,2}) /);
    if (dayOfMonth) return day(Date.UTC(y, index, Number(dayOfMonth[1])));
    return monthRange(y, index);
  }
  return null;
}

/* ---------- Intent ---------- */

const NUMBERS: Record<string, number> = {
  שני: 2, שתי: 2, שניים: 2, שלוש: 3, שלושה: 3, שלושת: 3, ארבע: 4, ארבעה: 4, ארבעת: 4,
  חמש: 5, חמישה: 5, חמשת: 5, שש: 6, שישה: 6, ששת: 6, שבע: 7, שבעה: 7, שבעת: 7,
  שמונה: 8, שמונת: 8, תשע: 9, תשעה: 9, תשעת: 9, עשר: 10, עשרה: 10, עשרת: 10,
};

const REPORT = "(?:[והבלמש]{0,2})דוח(?:ות)?";
const PLURAL = "(?:[והבלמש]{0,2})דוחות";

const ASK =
  "תני|תן|תתני|תתן|לתת|תביאי|תביא|הביאי|להביא|תראי|תראה|הראי|להראות|תציגי|תציג|הציגי|הצג|להציג|לראות|לקבל|" +
  "תמצאי|תמצא|מצאי|למצוא|חפשי|חפש|תחפשי|תחפש|לחפש|חיפוש|תפתחי|תפתח|פתחי|לפתוח|תשלפי|לשלוף|תוציאי|תוציא|להוציא";

const WRITE =
  "תוסיפי|תוסיף|הוסיפי|להוסיף|תכתבי|תכתוב|כתבי|לכתוב|תרשמי|תרשום|רשמי|לרשום|תמלאי|תמלא|מלאי|למלא|" +
  "תתקני|תקני|לתקן|תשני|לשנות|תעדכני|עדכני|לעדכן|תמחקי|מחקי|למחוק|[והל]?משימה|[וה]?משימת|סוכם|סיכמנו|ביקשתי|הנחיתי|המלצתי|הצעתי";

const DELIVERY_WORDS: [Exclude<HiliDelivery, "any">, RegExp][] = [
  ["word", /(?:^|[\s-])(?:(?:[בלוכ]{0,2}-?)?(?:ווא?רד|ווארד|word|docx?)|(?:[בכ]-?|קובץ )ורד)(?=$|\s)/],
  ["pdf", /(?:^|[\s-])(?:[בלוכ]{0,2}-?)?(?:pdf|פי ?די ?אף|פידיאף)(?=$|\s)/],
  ["whatsapp", /(?:^|[\s-])(?:[בלו]{0,2}-?)?(?:וו?א?טס?אפ|וו?א?צאפ|וו?טסאפ|whats ?app)(?=$|\s)/],
  ["email", /(?:^|[\s-])(?:[בלו]{0,2}-?)?(?:אי?מייל|מייל|דואר|דואל|e?-?mail)(?=$|\s)/],
  ["print", /(?:^|\s)(?:תדפיסי|תדפיס|הדפיסי|הדפס|להדפיס|הדפסה|הדפסת)(?=$|\s)/],
];

export function deliveryInMessage(message: string): HiliDelivery {
  const text = commandText(message);
  return DELIVERY_WORDS.find(([, pattern]) => pattern.test(text))?.[0] ?? "any";
}

const SEND = "תשלחי|תשלח|שלחי|שלח|לשלוח|שליחה|שליחת|תשתפי|תשתף|שתפי|שתף|לשתף|שיתוף|תעבירי|תעביר|העבירי";
const DOWNLOAD = "תורידי|תוריד|הורידי|הורד|להוריד|הורדה|הורדת|תפיקי|תפיק|הפיקי|להפיק|הפקת|תייצאי|לייצא|ייצוא";

/** A short request to Hili, and not the description of a visit. */
function isCommand(text: string) {
  return text.length <= 160 && text.split(" ").length <= 22 && !hasWord(text, WRITE);
}

/** Words of a visit description: who has to do something, and what was done. */
const NARRATIVE =
  "הייתי|ביקרתי|עבדנו|עבדתי|דיברנו|דיברתי|שוחחתי|הצוות|לצוות|המנהלת|למנהלת|המנהל|הגננת|המטפלת|המטפלות|להורים|הורים|ההורים|צריכים|עליה|עליו|עליהם|שתשלח|שישלח|שישלחו|עד מחר";

export function asksToExport(message: string) {
  const text = commandText(message);
  if (!isCommand(text)) return false;
  const delivery = deliveryInMessage(message);
  const aboutReport = hasWord(text, REPORT);
  if (!aboutReport && (hasWord(text, NARRATIVE) || /(?:^|\s)\S+ (?:צריך|צריכה|אמור|אמורה) /.test(text) && !/(?:^|\s)אני (?:צריך|צריכה)/.test(text))) {
    return false;
  }
  const target = aboutReport || hasWord(text, "אותו|אותם|זה|הקובץ|קובץ|המסמך|מסמך");
  const length = text.split(" ").length;
  const short = length <= 4;
  if (delivery === "print") return target || short;
  if (delivery !== "any") {
    const verbs = `${SEND}|${DOWNLOAD}|${ASK}|תכיני|תכין|הכיני|להכין|תמירי|להמיר|המרה|תשמרי|לשמור`;
    if (!hasWord(text, verbs)) return short && (target || length <= 2);
    if (target) return true;
    // Without a report word, only a direct request to Hili counts.
    return (
      length <= 8 &&
      new RegExp(`^(?:(?:הילי|אז|עכשיו|בבקשה|אפשר|תוכלי|את יכולה|אני רוצה|אני צריכה|אני צריך|רוצה|אשמח) )*(?:${verbs})(?=$|\\s)`).test(text)
    );
  }
  return (
    !hasWord(text, "מהדוח|מתוך") &&
    hasWord(text, REPORT) &&
    hasWord(text, "תשלחי|תשלח|שלחי|שלח|לשלוח|שליחת|תשתפי|תשתף|שתפי|שתף|לשתף|שיתוף|תורידי|תוריד|הורידי|הורד|להוריד|הורדת")
  );
}

/** Copying the text of an earlier report is done only when asked for clearly. */
export function asksToCopy(message: string) {
  const text = commandText(message);
  if (/(?:בלי|לא|אל|ללא) (?:\S+ )?(?:להעתיק|תעתיקי|העתק|לשכפל|תשכפלי)/.test(text)) return false;
  return /(?:תעתיקי|תעתיק|העתיקי|להעתיק|העתק|העתקה|תשכפלי|תשכפל|שכפלי|לשכפל|שכפול|דוח דומה|המשך מ(?:ה)?ביקור|להמשיך מ(?:ה)?ביקור|תמשיכי מ(?:ה)?ביקור|על בסיס ה?(?:דוח|ביקור)|לפי ה?(?:דוח|ביקור) ה?(?:קודם|אחרון))/.test(
    text
  );
}

/** "דוח חדש" said directly. A new kindergarten alone does not mean a new report. */
export function asksForNewReport(message: string) {
  const text = commandText(message);
  if (/(?:לא|בלי|אל) (?:\S+ )?דוח חדש/.test(text)) return false;
  if (/(?:הכי|ביותר) |הדוח החדש ביותר|דוח חדש ביותר|הכי חדש/.test(text)) return false;
  if (asksToCopy(text)) return false;
  return /דוח חדש|דוח נוסף|דוח ריק|להתחיל דוח|ליצור דוח|תתחילי דוח|תיצרי דוח/.test(text);
}

/** Choosing a kindergarten that already has reports, to start a new one. */
export function asksForExistingKindergarten(message: string) {
  const text = commandText(message);
  if (!isCommand(text) || asksToCopy(text)) return false;
  return (
    /(?:^|\s)[בלמ]?מעון (?:ה)?קיים|מעונות (?:ה)?(?:קיימים|שמורים|שלי)|רשימת (?:ה)?מעונות|בחירת מעון|לבחור מעון/.test(text)
  );
}

function asksForReports(text: string) {
  if (!isCommand(text)) return false;
  if (/^(?:ה?דוח האחרון|ה?דוחות(?: ה?אחרונים| שלי)?|(?:כל )?ה?דוחות שלי|רשימת ה?דוחות)$/.test(text)) return true;
  if (!hasWord(text, REPORT) && !/(?:מה|את) (?:האחרון|האחרונים)/.test(text)) return false;
  if (/^(?:מה|אילו|איזה) (?:הם )?ה?דוחות|(?:כמה|אילו|איזה|איזו) דוח|(?:יש|נשמרו|נשמר) (?:לי )?(?:\S+ )?דוח|מה (?:כתוב|כתבתי|רשום|רשמתי|היו|היה|היו|המשימות|ההערות)/.test(text)) {
    return true;
  }
  if (/(?:צריך|צריכה|רוצה|מבקש|מבקשת) (?:את )?(?:ה?דוח ה?אחרון|כל ה?דוחות|ה?דוחות)/.test(text)) return true;
  // The request word comes before the report, close to the start.
  return new RegExp(`(?:^|\\s)(?:${ASK})(?: \\S+){0,4} (?:${REPORT}|האחרון|האחרונים)(?=$|\\s)`).test(text);
}

function wantsOne(text: string) {
  if (hasWord(text, PLURAL)) return false;
  return /דוח ה?(?:אחרון|ראשון|קודם|ישן|עדכני)|(?:את|מה) ה?אחרון|הכי (?:אחרון|חדש|עדכני|ישן)|לפני האחרון|(?:תפתחי|תפתח|פתחי|לפתוח) (?:לי )?(?:את )?ה?דוח/.test(
    text
  );
}

/** Combine what the model understood with what the message says clearly. */
export function resolveAction(model: HiliReportAction, message: string): HiliReportAction {
  const text = commandText(message);
  if (asksForNewReport(text)) return "new";
  if (asksToCopy(text) && isCommand(text)) return "continue";
  if (asksToExport(message)) return "export";
  if (asksForExistingKindergarten(text)) return "visit";
  if (model === "continue") {
    // Without a clear request to copy, an earlier report is never copied.
    return isCommand(text) ? "visit" : "fill";
  }
  if (model === "export" && hasWord(text, WRITE)) return "fill";
  if ((model === "fill" || model === "new" || model === "visit") && asksForReports(text)) {
    return wantsOne(text) ? "open" : "search";
  }
  if (model === "open" && hasWord(text, PLURAL) && isCommand(text)) return "search";
  return model;
}

/** Requests that are about reports even when the model thought otherwise. */
export function isClearReportRequest(message: string) {
  const text = commandText(message);
  return (
    (asksToExport(message) && hasWord(text, REPORT)) ||
    (asksForReports(text) && hasWord(text, REPORT)) ||
    asksForExistingKindergarten(text)
  );
}

/* ---------- Matching ---------- */

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function uniqueKindergartenCards(cards: HiliReportCard[]) {
  const seen = new Map<string, HiliReportCard>();
  for (const card of cards) {
    const key = kindergartenKey(card.kindergartenName);
    if (key && !seen.has(key)) seen.set(key, card);
  }
  return [...seen.values()];
}

/**
 * The saved kindergarten that the message names, as whole words. A number right
 * after the name is part of another name. The longest name wins, so "הדקל הצפוני"
 * is not read as "הדקל".
 */
export function mentionedKindergarten(cards: HiliReportCard[], message: string) {
  const text = plain(message);
  if (!text) return null;
  const hits = uniqueKindergartenCards(cards)
    .map((card) => ({ card, name: kindergartenKey(card.kindergartenName) }))
    .filter(({ name }) => {
      if (name.length < 2) return false;
      const pattern = new RegExp(
        `(?<![\\p{L}\\p{N}])(?:(?:ב|ל|מ|של |ה)?מעון |ב|ל|מ)?${escapeRegExp(name)}(?![\\p{L}\\p{N}])(?!\\s*\\d)`,
        "u"
      );
      return pattern.test(text);
    });
  const longest = hits.filter(
    ({ name }) => !hits.some((other) => other.name !== name && other.name.includes(name))
  );
  return longest.length === 1 ? longest[0].card : null;
}

/** A shorter form of a Hebrew word, so "ארוחות" also finds "ארוחה". */
function root(word: string) {
  const bare = word.length > 4 && word.startsWith("ה") ? word.slice(1) : word;
  const cut = bare.replace(/(?:ות|ים|יות|ית|ה|ת)$/, "");
  return cut.length >= 3 ? cut : bare;
}

function wordIn(haystack: string, word: string) {
  return stems(word).some((stem) => stem.length >= 2 && haystack.includes(root(stem)));
}

function nameMatches(saved: string, wanted: string) {
  const a = kindergartenKey(saved);
  const b = kindergartenKey(wanted);
  if (!a || !b) return false;
  if (a === b || a.includes(b) || b.includes(a)) return true;
  const parts = searchWords(b);
  return parts.length > 0 && parts.every((part) => wordIn(a, part));
}

function cardsOfKindergarten(cards: HiliReportCard[], name: string) {
  const key = kindergartenKey(name);
  const exact = cards.filter((card) => kindergartenKey(card.kindergartenName) === key);
  return exact.length ? exact : cards.filter((card) => nameMatches(card.kindergartenName, name));
}

function countInMessage(text: string) {
  const found = text.match(/(?:^|\s)(\d{1,2}|\S+) (?:ה)?דוחות/);
  if (!found) return 0;
  return NUMBERS[found[1]] ?? (/^\d+$/.test(found[1]) ? smallInt(found[1], 20) : 0);
}

const SECTION_WORDS: [string, RegExp][] = [
  ["Operational", /משימ/],
  ["notes", /הערות|דגשים|לביקור הבא/],
  ["Reflective", /רפלקטיב/],
  ["DuringWork", /תוך כדי עבודה/],
  ["Staff", /שמות ה?צוות|מי (?:היה|היו|היתה|הייתה|הצוות)|אנשי ה?צוות|נשות ה?צוות/],
  ["infants", /תינוקות/],
  ["toddlers", /פעוטות/],
  ["olders", /בוגרים/],
  ["mixed", /מעורבת/],
];

const SECTION_NOISE = /משימ|אופרטיב|הערות|דגשים|רפלקטיב|עבודה|שמות|צוות|תינוקות|פעוטות|בוגרים|מעורבת|כיתת|כיתה/;
const FILLER = new Set("תוך כדי אנשי נשות הבא לפני אחרי בין עד שבו שבה שבהם בהם בהן קשור קשורים שקשור שקשורים עוסק עוסקים שעוסק שעוסקים כולל כוללים שכולל שכוללים לעצמי עצמי".split(" "));

/**
 * The final search. What the message says clearly is added to what the model
 * understood, and generic words never become a filter.
 */
export function completeSearch(options: {
  model: HiliSearch;
  legacyQuery?: string;
  message: string;
  cards: HiliReportCard[];
  today: string;
  action: HiliReportAction;
  instructorName?: string;
}): HiliSearch {
  const { cards, message, action } = options;
  const text = commandText(message);
  const search: HiliSearch = { ...options.model, keywords: [...options.model.keywords] };
  const short = text.split(" ").length <= 30;

  const named = mentionedKindergarten(cards, message);
  if (named) search.kindergarten = named.kindergartenName;

  if (short) {
    const period = periodInMessage(message, options.today);
    if (period) Object.assign(search, period);
    // The model sometimes adds the date of a report that nobody mentioned.
    else if (!/\d|יום|ימים|יומיים|שבוע|חודש|חצי שנה|שנה|שנת|רבעון|תקופה|מאז|לפני|אחרי|קיץ|חורף|סתיו|אביב|חג|חנוכה|פסח|תחילת|סוף|בין|באותו|אותו תאריך|אותה תקופה|ראשון|שני|שלישי|רביעי|חמישי|שישי/.test(text.replace(/דוח ה?(?:ראשון|שני)/g, ""))) {
      search.from = "";
      search.to = "";
    }
    const count = countInMessage(text);
    if (count) search.limit = count;
    if (/(?:כמה|מספר|כמות) (?:ה)?(?:דוחות|ביקורים|הדרכות)/.test(text)) search.count = true;
    if (/(?:הדוח|הביקור) (?:ה)?(?:ראשון|ישן)|הכי (?:ישן|ישנים|מוקדם)|מהישן לחדש/.test(text)) search.order = "oldest";
    if (/לפני (?:ה)?אחרון|שלפני האחרון/.test(text)) {
      search.skip = 1;
      search.limit = 1;
    }
    if (/(?:לא|טרם) אושר|ממתינ\S* לאישור|שלא אישרתי|לא אישרתי/.test(text)) search.unapproved = true;
    if (/(?:^|\s)(?:מה|מי|מתי|איפה|אילו) (?:כתוב|כתבתי|רשום|רשמתי|היו|היה|היתה|הייתה|המשימות|ההערות|הדגשים|נכתב|נאמר|סוכם)|תסכמי|סכמי|לסכם|סיכום של|תזכירי|הזכירי/.test(text)) {
      search.question = true;
    }
    if (/(?:הדוח|הקובץ) (?:הזה|הנוכחי|הפתוח|שפתוח)/.test(text)) search.current = true;
    if (!search.section && (search.question || /דוחות (?:על|של|עם|ב)/.test(text))) {
      search.section = SECTION_WORDS.find(([, pattern]) => pattern.test(text))?.[0] ?? "";
    }
    if (!search.limit && !count && !hasWord(text, PLURAL) && /(?:דוח|ביקור) ה?(?:אחרון|ראשון|קודם|עדכני)|(?:את|מה) האחרון|הכי (?:אחרון|חדש|עדכני|ישן)/.test(text)) {
      search.limit = 1;
    }
    if (hasWord(text, PLURAL) && !count && search.limit === 1) search.limit = 0;
  }
  if (search.from && search.to && search.from > search.to) {
    [search.from, search.to] = [search.to, search.from];
  }

  // The model may still answer with one free phrase.
  const legacy = options.legacyQuery?.trim() ?? "";
  if (legacy && !search.kindergarten && !search.instructor && !search.keywords.length && !search.from && !search.to) {
    const period = periodInMessage(legacy, options.today);
    if (period) Object.assign(search, period);
    const rest = searchWords(legacy).join(" ");
    if (rest) {
      if (cardsOfKindergarten(cards, rest).length) search.kindergarten = rest;
      else search.keywords = [rest];
    }
  }

  // The account's own name is on every report, and is rarely what was asked.
  if (search.instructor) {
    const said = searchWords(search.instructor).some((word) => text.includes(word));
    if (!said) search.instructor = "";
  }
  // A name that the model took from the open form, and the message did not say.
  if (search.kindergarten && !named && !searchWords(search.kindergarten).some((word) => wordIn(text, word))) {
    if (action !== "continue" && action !== "visit" && !/(?:שלו|שלה|אותו מעון|המעון הזה|ממנו|שם)(?:$|\s)/.test(text)) {
      search.kindergarten = "";
    }
  }

  search.keywords = search.keywords.filter((keyword) => {
    const rest = searchWords(keyword).filter((word) => !FILLER.has(word) && !(search.section && SECTION_NOISE.test(word)));
    if (!rest.length) return false;
    // A request made only of general words has no topic to search for.
    if (!searchWords(text).length) return false;
    if (search.kindergarten && kindergartenKey(keyword) === kindergartenKey(search.kindergarten)) return false;
    return true;
  });

  // When nothing was understood, a topic after "על" or "בנושא" is still searched.
  if (short && !hasFilters(search) && !search.question) {
    const topic = text.match(/(?:^|\s)(?:על|בנושא|בנוגע|לגבי|בעניין|שקשור(?:ים)?|שכתוב (?:בו|בהם)|שמופיע(?:ה)? (?:בו|בהם)) (.+)$/);
    const rest = topic ? searchWords(topic[1]).filter((word) => !FILLER.has(word)) : [];
    if (rest.length) search.keywords = [rest.join(" ")];
  }
  return search;
}

export function hasFilters(search: HiliSearch) {
  return Boolean(
    search.kindergarten ||
      search.instructor ||
      search.from ||
      search.to ||
      search.keywords.length ||
      search.unapproved ||
      (search.section && !search.question)
  );
}

export function needsContent(search: HiliSearch) {
  return Boolean(search.keywords.length || search.section || search.unapproved || search.question);
}

/* ---------- Content ---------- */

type Part = { field: string; label: string; text: string };

function partsOf(form: ReportForm, section = ""): Part[] {
  const parts: Part[] = [];
  for (const row of REPORT_ROWS) {
    const rowMatch = !section || section === row.key;
    if (rowMatch || section === "Staff") {
      parts.push({ field: `${row.key}Staff`, label: `${row.label}, צוות`, text: form[`${row.key}Staff`] ?? "" });
    }
    REPORT_COLS.forEach((col, index) => {
      if (rowMatch || section === col) {
        parts.push({
          field: `${row.key}${col}`,
          label: `${row.label}, ${REPORT_HEADINGS[index + 1]}`,
          text: form[`${row.key}${col}`] ?? "",
        });
      }
    });
  }
  if (!section || section === "notes") {
    parts.push({ field: "notes", label: "הערות ודגשים לביקור הבא", text: form.notes ?? "" });
  }
  if (!section) {
    parts.push(
      { field: "kindergartenAddress", label: "כתובת", text: form.kindergartenAddress ?? "" },
      { field: "authority", label: "רשות", text: form.authority ?? "" },
      { field: "kindergartenSymbol", label: "סמל מעון", text: form.kindergartenSymbol ?? "" }
    );
  }
  return parts.filter((part) => part.text.trim());
}

function keywordScore(haystack: string, keyword: string) {
  const phrase = plain(keyword);
  if (haystack.includes(phrase)) return 3;
  const list = searchWords(keyword);
  if (!list.length) return 0;
  const hits = list.filter((word) => wordIn(haystack, word)).length;
  return hits === list.length ? 2 : hits ? 1 : 0;
}

function clip(text: string, max: number) {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max).trimEnd()}…` : flat;
}

export type HiliFound = HiliReportCard & { excerpt?: string };

function dateOf(card: HiliReportCard, createdAt?: string) {
  const time = parseReportDate(card.reportDate);
  if (time != null) return time;
  return createdAt ? parseReportDate(israelToday(new Date(createdAt))) : null;
}

export type HiliContent = { form: ReportForm; createdAt: string };

/** The reports that fit the search, in the requested order. */
export function runSearch(
  cards: HiliReportCard[],
  search: HiliSearch,
  content: Map<string, HiliContent> = new Map()
): HiliFound[] {
  let found: HiliFound[] = search.kindergarten ? cardsOfKindergarten(cards, search.kindergarten) : cards;
  if (search.instructor) {
    const byName = found.filter((card) => nameMatches(card.instructorName, search.instructor));
    // A person's name may also be one of the staff inside the report.
    if (byName.length || !content.size) found = byName;
    else search = { ...search, keywords: [...search.keywords, search.instructor] };
  }
  const from = search.from ? parseReportDate(search.from) : null;
  const to = search.to ? parseReportDate(search.to) : null;
  if (from != null || to != null) {
    found = found.filter((card) => {
      const time = dateOf(card, content.get(card.id)?.createdAt);
      return time != null && (from == null || time >= from) && (to == null || time <= to);
    });
  }
  if (search.unapproved) {
    found = found.filter((card) => content.get(card.id)?.form[HILI_REVIEW] === "1");
  }
  if (search.section && !search.question) {
    found = found.filter((card) => {
      const form = content.get(card.id)?.form;
      return form ? partsOf(form, search.section).length > 0 : false;
    });
  }
  if (search.keywords.length) {
    const scored = found
      .map((card) => {
        const form = content.get(card.id)?.form;
        const parts = form ? partsOf(form, search.question ? "" : search.section) : [];
        const head = plain(`${card.kindergartenName} ${card.instructorName}`);
        const body = plain(parts.map((part) => part.text).join(" \n "));
        const scores = search.keywords.map((keyword) =>
          Math.max(keywordScore(body, keyword), search.section ? 0 : keywordScore(head, keyword))
        );
        const best = Math.max(...scores);
        const part = parts.find((item) =>
          search.keywords.some((keyword) => keywordScore(plain(item.text), keyword) === best)
        );
        return {
          card: part ? { ...card, excerpt: clip(`${part.label}: ${part.text}`, 110) } : card,
          best,
          total: scores.reduce((sum, score) => sum + score, 0),
        };
      })
      .filter((item) => item.best > 0);
    // Whole phrases win over a single shared word.
    const top = Math.max(0, ...scored.map((item) => item.best));
    found = scored
      .filter((item) => top < 2 || item.best >= 2)
      .sort((a, b) => (search.limit === 1 ? 0 : b.total - a.total))
      .map((item) => item.card);
  }
  if (search.order === "oldest") found = [...found].reverse();
  return found.slice(search.skip);
}

/** What is written in one report, word for word, for a question about it. */
export function contentAnswer(form: ReportForm, search: HiliSearch) {
  let parts = partsOf(form, search.section).filter(
    (part) => !["kindergartenAddress", "authority", "kindergartenSymbol"].includes(part.field)
  );
  if (search.keywords.length) {
    const hits = parts.filter((part) =>
      search.keywords.some((keyword) => keywordScore(plain(part.text), keyword) > 0)
    );
    if (hits.length) parts = hits;
  }
  if (!parts.length) return search.section ? "בחלק הזה של הדוח לא נכתב תוכן." : "בדוח הזה עדיין לא נכתב תוכן.";
  const lines: string[] = [];
  let length = 0;
  for (const part of parts) {
    const line = `${part.label}: ${clip(part.text, 260)}`;
    if (length + line.length > 1100 && lines.length) {
      lines.push("ההמשך נמצא בדוח המלא.");
      break;
    }
    lines.push(line);
    length += line.length;
  }
  return lines.join("\n");
}

export function describeSearch(search: HiliSearch) {
  const show = (value: string) => value.split("-").reverse().map(Number).join(".");
  const bits: string[] = [];
  if (search.kindergarten) bits.push(`מעון ${search.kindergarten.replace(/^מעון\s+/, "")}`);
  if (search.instructor) bits.push(search.instructor);
  if (search.from && search.from === search.to) bits.push(show(search.from));
  else if (search.from && search.to) bits.push(`בין ${show(search.from)} ל־${show(search.to)}`);
  else if (search.from) bits.push(`מ־${show(search.from)}`);
  else if (search.to) bits.push(`עד ${show(search.to)}`);
  if (search.keywords.length) bits.push(`"${search.keywords.slice(0, 2).join(", ")}"`);
  if (search.section && !search.question) {
    const row = REPORT_ROWS.find((item) => item.key === search.section);
    const col = REPORT_COLS.indexOf(search.section as (typeof REPORT_COLS)[number]);
    bits.push(row?.label ?? (col >= 0 ? REPORT_HEADINGS[col + 1] : search.section === "Staff" ? "צוות" : "הערות"));
  }
  if (search.unapproved) bits.push("טיוטות שלא אושרו");
  return bits.join(", ");
}
