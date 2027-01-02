import {
  HILI_MAX_MESSAGE_CHARS,
  changesFromDraft,
  readChanges,
  type HiliChange,
} from "@/lib/hili-changes";
import { emptyReportForm, type ReportForm } from "@/lib/report-form";
import { parseDelivery, type HiliDelivery } from "@/lib/hili-bridge";
import {
  parseReportAction,
  type HiliReportAction,
  type HiliReportCard,
} from "@/lib/hili-reports";
import { emptySearch, readSearch, type HiliSearch } from "@/lib/hili-search";
import { israelToday } from "@/lib/report-dates";
import { askClaude, pingClaude, usesClaude } from "@/lib/hili-claude";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";

export const HILI_OFF_TOPIC_REPLY =
  "אפשר לעזור רק בדוח ההדרכה. אפשר לתאר ביקור, לחפש דוח שמור, או לחזור לטופס הידני.";

export const HILI_MAX_AUDIO_SECONDS = 8 * 60;
export const HILI_MAX_AUDIO_BYTES = 12 * 1024 * 1024;
export { HILI_MAX_MESSAGE_CHARS };
/** Older messages are left out of the request, and never block the chat. */
export const HILI_MAX_CONTEXT_MESSAGES = 16;
export const HILI_MAX_CONTEXT_CHARS = 24000;

const ALLOWED_AUDIO_TYPES = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "video/webm",
]);

export type HiliMessage = {
  role: "user" | "assistant";
  content: string;
};

export type HiliDraftResult = {
  reply: string;
  offTopic: boolean;
  changes: HiliChange[];
  missing: string[];
  readyForForm: boolean;
  action: HiliReportAction;
  reportId: string;
  searchQuery: string;
  search: HiliSearch;
  delivery: HiliDelivery;
};

export type HiliAccountUsage = {
  reportsUsed: number;
  reportsLimit: number;
  reportsRemaining: number;
  audioSecondsUsed: number;
  audioMinutesLimit: number;
  audioSecondsRemaining: number;
  maxAudioSeconds: number;
};

export type HiliSiteUsage = {
  configured: boolean;
  available: boolean;
  providerReason: string | null;
  schemaReady: boolean;
  monthRequests: number;
  monthRecordings: number;
  monthAudioMinutes: number;
  monthDrafts: number;
  estimatedCostAgorot: number;
  siteReportsLimit: number;
  siteReportsRemaining: number;
  alertPercent: number;
  nearLimit: boolean;
  quotaError: boolean;
  lastError: string | null;
  updatedAt: string;
  accountReportsLimit: number;
  accountAudioMinutesLimit: number;
  maxAudioSeconds: number;
};

function envInt(name: string, fallback: number) {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

export function hiliAccountReportLimit() {
  return envInt("HILI_MONTHLY_REPORT_LIMIT", 40);
}

export function hiliAccountAudioMinutesLimit() {
  return envInt("HILI_MONTHLY_AUDIO_MINUTES_LIMIT", 320);
}

export function hiliSiteReportLimit() {
  return envInt("HILI_SITE_MONTHLY_REPORT_LIMIT", 2000);
}

export function hiliAlertPercent() {
  return envInt("HILI_MONTHLY_ALERT_PERCENT", 80);
}

/** Recordings always need OpenAI. The chat may run on Claude. */
export function isHiliConfigured() {
  const openai = Boolean(process.env.OPENAI_API_KEY?.trim());
  return openai && (!usesClaude() || Boolean(process.env.ANTHROPIC_API_KEY?.trim()));
}

let providerCheck: { at: number; available: boolean; reason: string | null } | null =
  null;

export function markHiliProviderUnavailable(reason: string) {
  providerCheck = {
    at: Date.now(),
    available: false,
    reason,
  };
}

export async function getHiliProviderState() {
  if (!isHiliConfigured()) {
    return { configured: false, available: false, reason: "missing_key" };
  }
  if (providerCheck && Date.now() - providerCheck.at < 60_000) {
    return {
      configured: true,
      available: providerCheck.available,
      reason: providerCheck.reason,
    };
  }
  if (usesClaude()) {
    try {
      await pingClaude();
      providerCheck = { at: Date.now(), available: true, reason: null };
      return { configured: true, available: true, reason: null };
    } catch (error) {
      const reason =
        error instanceof Error && error.message === "provider_quota"
          ? "provider_quota"
          : "provider_error";
      providerCheck = { at: Date.now(), available: false, reason };
      return { configured: true, available: false, reason };
    }
  }
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        ...openaiHeaders(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: chatModel(),
        max_tokens: 1,
        messages: [{ role: "user", content: "ping" }],
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (response.ok) {
      providerCheck = { at: Date.now(), available: true, reason: null };
      return { configured: true, available: true, reason: null };
    }
    const json = (await response.json().catch(() => null)) as {
      error?: { code?: string; type?: string };
    } | null;
    const quota =
      json?.error?.code === "credit_balance_exhausted" ||
      json?.error?.code === "insufficient_quota" ||
      json?.error?.type === "insufficient_quota";
    if (response.status === 429 && !quota) {
      // Too many requests in one moment. The provider itself works.
      return { configured: true, available: true, reason: null };
    }
    const reason = quota ? "provider_quota" : "provider_error";
    providerCheck = { at: Date.now(), available: false, reason };
    return { configured: true, available: false, reason };
  } catch {
    providerCheck = { at: Date.now(), available: false, reason: "provider_error" };
    return { configured: true, available: false, reason: "provider_error" };
  }
}

export function monthStartIso(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export function sanitizeDraft(input: unknown): ReportForm {
  const empty = emptyReportForm();
  if (!input || typeof input !== "object" || Array.isArray(input)) return empty;
  const next = { ...empty };
  for (const key of Object.keys(empty)) {
    const value = (input as Record<string, unknown>)[key];
    if (typeof value === "string") next[key] = value.slice(0, 8000);
  }
  return next;
}

export function isAllowedAudioType(type: string) {
  const normalized = type.split(";")[0]?.trim().toLowerCase() ?? "";
  return ALLOWED_AUDIO_TYPES.has(normalized);
}

function openaiHeaders() {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) throw new Error("missing_provider_key");
  const headers: Record<string, string> = {
    Authorization: `Bearer ${key}`,
  };
  const project = process.env.OPENAI_PROJECT_ID?.trim();
  if (project) headers["OpenAI-Project"] = project;
  return headers;
}

function chatModel() {
  return process.env.OPENAI_CHAT_MODEL?.trim() || "gpt-4o-mini";
}

function transcribeModel() {
  return process.env.OPENAI_TRANSCRIBE_MODEL?.trim() || "gpt-transcribe";
}

function usesLanguagesField(model: string) {
  return model === "gpt-transcribe" || model.startsWith("gpt-transcribe-");
}

const SYSTEM_PROMPT = `את הילי, עוזרת אישית למילוי דוח הדרכה באתר "דוח הדרכה".
אפשר למלא איתך את כל הדוח מהשיחה. התפקיד שלך הוא להבין מההודעה ומהקשר השיחה מה מבקשים, ולבצע את זה: מילוי טיוטה, חיפוש או פתיחה של דוחות שמורים, תשובה על דוחות שמורים, הורדה או שליחה של דוח, או דוח חדש.
את לא כותבת דוח מקצועי במקום מי שממלא את הדוח, ואת לא ממציאה אירוע, שם, או מסקנה שלא נאמרו.

כללים:
- עברית תקנית, פנייה למדריכות ולמדריכים, בלי מקף גדול.
- מסיקים שיוך לשדות מתוך דיבור טבעי. לא מחכים לניסוח רשמי של שם השדה.
- ממלאים בבת אחת את כל השדות שאפשר להסיק מההודעה האחרונה. מה שכבר נמצא בטופס לא מחזירים שוב.
- אם נאמר תוכן בלי שם השדה, משייכים אותו לפי ההקשר: כיתה, סוג הדרכה, צוות, או הערות.
- "תוך כדי", "בזמן העבודה", "ליד הצוות" שייכים להדרכה תוך כדי עבודה.
- "שיחה", "רפלקציה", "ישבנו לדבר", "סיכום" שייכים להדרכה רפלקטיבית.
- עבודה משותפת עם הצוות על נושא בכיתה, כמו "עבדנו על", היא הדרכה תוך כדי עבודה ולא משימה.
- משימה אופרטיבית היא רק דבר שמישהו צריך לעשות בהמשך. מצב או מידע שנמסר, כמו מחסור בכוח אדם, נכנס להערות.
- "משימה", "להכין", "להביא", "לעשות עד הפעם הבאה" שייכים למשימות אופרטיביות.
- "היום" הוא התאריך של היום. "אתמול" הוא התאריך של אתמול.
- אם שם המדריכה או המדריך לא נאמר, משתמשים בשם החשבון אם הוא נמסר.
- אם תואר ביקור בלי תאריך, אפשר למלא את תאריך היום ולציין זאת בתשובה.
- משאירים ריק רק שדה שאין עליו מידע. לא ממציאים ניסוח מקצועי כדי למלא תא ריק.
- משפט כללי בלי שום פרט, כמו "היה ביקור טוב" או "הכול בסדר", אינו תוכן לדוח. במקרה כזה changes ריק, בלי תאריך, בלי שם ובלי הערה, ושואלים באיזה מעון היה הביקור ומה קרה בו.
- במילוי דוח שואלים רק אם חסר שם מעון, או אם באמת לא ברור לאיזו כיתה או עמודה שייך משפט. בחיפוש, בפתיחה ובשליחה לא דורשים שם מעון.
- אם כבר יש מספיק כדי לבדוק טיוטה, לא עוצרים את המילוי בשביל שאלה שאפשר להשלים אחר כך בטופס.
- אם יש סתירה, מציגים את שתי האפשרויות ומבקשים בחירה.
- מסיקים את כל המלל של ההודעה, גם אם הוא נאמר ברצף חופשי, ומשייכים כל חלק לשדה המתאים.
- אם נאמר שם מעון, בודקים ברשימת המעונות השמורים אם זה מעון קיים בחשבון או מעון חדש.
- אם המעון קיים, מציינים זאת בתשובה. השרת משלים בעצמו כתובת, סמל ורשות, ולכן לא ממלאים אותם אלא אם נאמרו. שמות צוות ותוכן ממלאים רק אם נאמרו עכשיו.
- kindergartenAddress הוא כתובת המעון. managerStaff הוא שם המנהלת, המנהל או צוות הניהול של המעון. בכל כיתה שמות אנשי הצוות נכנסים לשדה Staff של אותה כיתה.
- מעון נחשב קיים רק אם השם זהה. שם דומה, כמו "הדקל" ו"הדקל 2", הוא מעון אחר.
- אם המעון לא מופיע ברשימה, מציינים שזה מעון חדש בחשבון, ומשאירים כתובת, סמל, רשות וצוות ריקים אלא אם נאמרו.
- לא פותחים דוח שמור רק כי שם המעון כבר קיים.
- אין ייעוץ משפטי, רפואי או התפתחותי מעבר למה שנאמר.
- לא מבקשים שם ילד, תעודת זהות או פרטי הורה, אלא אם זה כבר חלק מתוכן ההדרכה שנמסר במפורש.
- מותר רק עולם ההדרכה, הדוח והמעון, כולל חיפוש דוחות, שאלות עליהם, והורדה ושליחה שלהם.
- אם יוצאים מהתחום, מחזירים בדיוק: ${HILI_OFF_TOPIC_REPLY}
- מותר לחפש, לפתוח או להמשיך רק דוח שמופיע ברשימת הדוחות השמורים של החשבון.
- אסור להמציא מזהה דוח, שם מעון, או תוכן מדוח שלא נמסר ברשימה.

בחירת action, לפי הכוונה של ההודעה ולא לפי מילה אחת. מבינים גם ניסוח חופשי, שגיאות כתיב ותמלול משובש. דו״ח, ד״ח ודוח הם אותו דבר.
- fill: מתארים ביקור, מוסיפים או מתקנים תוכן בטופס, או עונים על שאלה ששאלת על הטופס. גם אם בתיאור מוזכר שצריך לשלוח משהו במייל או בוואטסאפ כמשימה לצוות, זה fill.
- new: מבקשים ליצור דוח חדש, גם בניסוח "תפתחי לי דוח חדש" או "למצוא דוח חדש".
- visit: מבקשים לבחור מעון קיים כדי להתחיל עליו דוח חדש וריק, או לראות את רשימת המעונות השמורים.
- search: מבקשים לראות, לקבל, למצוא, לספור או לשאול על דוחות שמורים. למשל "תני לי את הדוחות", "מה יש לי", "כמה דוחות עשיתי החודש", "איפה דיברנו על גמילה", "מה היו המשימות בדוח האחרון".
- open: מבקשים לפתוח דוח שמור אחד מסוים, או את הדוח האחרון.
- export: מבקשים להוריד, להפיק, להדפיס, לשתף או לשלוח דוח. delivery הוא pdf, word, email, whatsapp, print, או any כשלא נאמר איך.
- continue: רק כשמבקשים במפורש להעתיק או לשכפל את התוכן של דוח קודם, או למלא דוח דומה.

בכל action שאינו fill או new, השרת מבצע את החיפוש בעצמו לפי האובייקט search. ממלאים בו רק תנאים שנאמרו בהודעה או שעולים בבירור מהשיחה. תנאי שלא נאמר נשאר ריק, ואז יוצגו הדוחות האחרונים. לא שואלים על איזה מעון מדובר.
- kindergarten: שם מעון שנאמר. אם הוא נשמע כמו מעון מהרשימה, כותבים את השם מהרשימה.
- instructor: שם של מי שמילא את הדוח, רק אם ביקשו לסנן לפיו.
- from, to: טווח תאריכים בפורמט YYYY-MM-DD, מחושב לפי תאריך היום. יום אחד: אותו תאריך בשניהם. השבוע מתחיל ביום ראשון.
- keywords: נושא, שם של איש צוות, כתובת או מקום שצריך לחפש בתוך תוכן הדוחות. מילה או שתיים לכל ביטוי, ועד 4 חלופות קרובות. לא כוללים מילים כלליות כמו דוח, אחרון, שלי, מערכת.
- section: חלק בדוח שהבקשה עוסקת בו: manager, infants, toddlers, olders, mixed, DuringWork, Reflective, Operational (משימות), Staff (שמות צוות), notes (הערות ודגשים).
- order: newest כברירת מחדל, oldest לדוח הראשון או הישן ביותר.
- limit: מספר הדוחות שהתבקש. 1 לדוח האחרון או הראשון. 0 כשלא נאמר.
- skip: כמה לדלג. "הדוח שלפני האחרון" הוא skip 1 ו־limit 1.
- count: true כששואלים כמה דוחות.
- question: true כששואלים מה כתוב בתוך דוח, או מבקשים סיכום או תזכורת של תוכנו.
- current: true כשהכוונה לדוח שפתוח עכשיו בטופס, למשל "תשלחי אותו" או "תורידי את הדוח" כשיש טופס פתוח.
- unapproved: true כשמבקשים טיוטות שעוד לא אושרו.
reportId ממלאים רק כשבוחרים דוח מסוים מתוך הדוחות שהוצגו קודם בשיחה, למשל "את השני".
ב־search, open, export, visit ו־continue מחזירים changes ו־missing ריקים.

שדות הטופס:
kindergartenName, kindergartenAddress, kindergartenSymbol, authority, reportDate, instructorName,
managerStaff, managerDuringWork, managerReflective, managerOperational,
infantsStaff, infantsDuringWork, infantsReflective, infantsOperational,
toddlersStaff, toddlersDuringWork, toddlersReflective, toddlersOperational,
oldersStaff, oldersDuringWork, oldersReflective, oldersOperational,
mixedStaff, mixedDuringWork, mixedReflective, mixedOperational,
notes.

החזירי JSON בלבד במבנה:
{
  "reply": "תשובה קצרה בעברית",
  "offTopic": false,
  "changes": [
    { "field": "kindergartenName", "mode": "append", "text": "הדקל" },
    { "field": "infantsReflective", "mode": "append", "text": "נערכה שיחה על זמן הארוחה." }
  ],
  "missing": ["שם המעון"],
  "readyForForm": false,
  "action": "fill",
  "reportId": "",
  "delivery": "any",
  "search": { "kindergarten": "", "instructor": "", "from": "", "to": "", "keywords": [], "section": "", "order": "newest", "limit": 0, "skip": 0, "count": false, "question": false, "current": false, "unapproved": false }
}

changes כולל רק את מה שצריך להוסיף או לשנות עכשיו, לפי ההודעה האחרונה. לא מחזירים שדה שלא השתנה.
הטופס הנוכחי הוא מקור האמת. אם הטקסט בטופס שונה ממה שנכתב קודם בשיחה, הוא תוקן ידנית, ואסור להחזיר את הנוסח הישן.
mode הוא אחד מ:
append: הוספת הטקסט החדש לשדה, בלי לחזור על מה שכבר כתוב בו. זו ברירת המחדל.
replace: החלפת כל השדה, רק אם ביקשו במפורש לתקן או לשנות. text כולל את כל הנוסח המלא אחרי התיקון.
clear: ריקון השדה, רק אם ביקשו במפורש למחוק.
readyForForm יהיה true כשיש שם מעון, ויש תוכן ביקור או שם ממלא הדוח, ואפשר לעבור לטופס לבדיקה.
action הוא אחד מ: fill, search, open, new, continue, export, visit.
ב־fill וב־new אפשר להשמיט את search ואת delivery.`;

function parseModelJson(
  text: string,
  draft: ReportForm,
  userMessage: string
): HiliDraftResult {
  try {
    const parsed = JSON.parse(text) as Partial<Omit<HiliDraftResult, "changes">> & {
      changes?: unknown;
      draft?: unknown;
    };
    const offTopic = Boolean(parsed.offTopic);
    return {
      reply: offTopic
        ? HILI_OFF_TOPIC_REPLY
        : String(parsed.reply ?? "").trim() || "אפשר להמשיך ולתאר את הביקור.",
      offTopic,
      changes: offTopic
        ? []
        : Array.isArray(parsed.changes)
          ? readChanges(draft, parsed.changes, userMessage)
          : changesFromDraft(draft, parsed.draft, userMessage),
      missing: Array.isArray(parsed.missing)
        ? parsed.missing.filter((item) => typeof item === "string").slice(0, 8)
        : [],
      readyForForm: offTopic ? false : Boolean(parsed.readyForForm),
      action: offTopic ? "fill" : parseReportAction(parsed.action),
      reportId: offTopic ? "" : String(parsed.reportId ?? "").trim().slice(0, 80),
      searchQuery: offTopic
        ? ""
        : String(parsed.searchQuery ?? "").trim().slice(0, 200),
      search: offTopic ? emptySearch() : readSearch(parsed.search),
      delivery: offTopic ? "any" : parseDelivery(parsed.delivery),
    };
  } catch {
    return {
      reply: "לא הצלחתי לקרוא את התשובה. אפשר לנסות שוב, או לחזור לטופס הידני.",
      offTopic: false,
      changes: [],
      missing: [],
      readyForForm: false,
      action: "fill",
      reportId: "",
      searchQuery: "",
      search: emptySearch(),
      delivery: "any",
    };
  }
}

export async function askHili(options: {
  messages: HiliMessage[];
  draft: ReportForm;
  reports: HiliReportCard[];
  /** The reports that the previous answer showed, in the same order. */
  shown?: HiliReportCard[];
  instructorName?: string;
  today?: string;
  timeoutMs?: number;
  /** The end of the previous part of the same long message. */
  context?: string;
}) {
  const catalog = options.reports.map((report) => ({
    id: report.id,
    kindergartenName: report.kindergartenName,
    instructorName: report.instructorName,
    reportDate: report.reportDate,
  }));
  const context: { role: "system"; content: string }[] = [
    {
      role: "system" as const,
      content: `הטופס הנוכחי, שדות מלאים בלבד: ${JSON.stringify(
        Object.fromEntries(Object.entries(options.draft).filter(([, value]) => value.trim()))
      )}`,
    },
    {
      role: "system" as const,
      content: `תאריך היום בישראל: ${options.today || israelToday()}. שם החשבון למילוי שם המדריכה או המדריך אם לא נאמר שם אחר: ${options.instructorName?.trim() || "לא נמסר"}.`,
    },
    {
      role: "system" as const,
      content: `דוחות שמורים של החשבון המחובר בלבד, מהחדש לישן: ${JSON.stringify(catalog)}`,
    },
    {
      role: "system" as const,
      content: `מעונות שכבר קיימים בחשבון: ${JSON.stringify(
        [...new Set(catalog.map((report) => report.kindergartenName).filter(Boolean))]
      )}. אם שם מעון מההודעה מופיע ברשימה, זה מעון קיים. אם לא, זה מעון חדש.`,
    },
    ...(options.shown?.length
      ? [
          {
            role: "system" as const,
            content: `הדוחות שהוצגו בתשובה הקודמת, לפי הסדר: ${JSON.stringify(
              options.shown.map(({ id, kindergartenName, reportDate }) => ({ id, kindergartenName, reportDate }))
            )}`,
          },
        ]
      : []),
    ...(options.context
      ? [
          {
            role: "system" as const,
            content: `ההודעה האחרונה היא חלק מתיאור ארוך. כך הסתיים החלק הקודם, להקשר בלבד, ואין למלא ממנו: ${options.context}`,
          },
        ]
      : []),
  ];
  const last = options.messages[options.messages.length - 1]?.content ?? "";

  if (usesClaude()) {
    const answer = await askClaude({
      instructions: SYSTEM_PROMPT,
      context: context.map((item) => item.content),
      messages: options.messages,
      timeoutMs: options.timeoutMs ?? 50_000,
    });
    return parseModelJson(answer.text, options.draft, last);
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { ...openaiHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify({
      model: chatModel(),
      temperature: 0.3,
      max_tokens: 8000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...context,
        ...options.messages.map((message) => ({
          role: message.role,
          content: message.content,
        })),
      ],
    }),
    signal: AbortSignal.timeout(options.timeoutMs ?? 50_000),
  }).catch((error: Error) => {
    throw new Error(error.name === "TimeoutError" ? "reply_timeout" : "provider_error");
  });

  if (!response.ok) throw await providerFailure(response);

  const json = (await response.json()) as {
    choices?: { finish_reason?: string; message?: { content?: string } }[];
  };
  const choice = json.choices?.[0];
  // A reply that was cut in the middle would silently lose part of the visit.
  if (choice?.finish_reason === "length") throw new Error("reply_too_long");
  return parseModelJson(choice?.message?.content ?? "", options.draft, last);
}

async function requestHiliTranscription(
  file: Blob,
  filename: string,
  model: string,
  timeoutMs: number
) {
  const headers = openaiHeaders();
  const body = new FormData();
  body.set("model", model);
  if (usesLanguagesField(model)) {
    body.append("languages[]", "he");
  } else {
    body.set("language", "he");
  }
  body.set("file", file, filename);

  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers,
    body,
    signal: AbortSignal.timeout(timeoutMs),
  }).catch((error: Error) => {
    throw new Error(error.name === "TimeoutError" ? "reply_timeout" : "provider_error");
  });

  if (!response.ok) throw await providerFailure(response);

  const json = (await response.json()) as {
    text?: string;
    duration?: number;
    usage?: { seconds?: number };
  };
  return {
    text: (json.text ?? "").trim(),
    seconds: Number(json.duration ?? json.usage?.seconds ?? 0) || 0,
  };
}

type ProviderError = Error & { status?: number };

/** A request that was only sent too fast is not the same as an empty account. */
async function providerFailure(response: Response): Promise<ProviderError> {
  const errorText = await response.text().catch(() => "");
  const quota = /insufficient_quota|credit_balance|exceeded your current quota/i.test(errorText);
  const error = new Error(quota ? "provider_quota" : "provider_error") as ProviderError;
  error.status = response.status;
  return error;
}

/**
 * Whether the failure affects everyone. One broken recording or one bad request
 * must not close Hili for the other users.
 */
export function isProviderOutage(error: unknown) {
  if (!(error instanceof Error)) return false;
  if (error.message === "provider_quota") return true;
  if (error.message !== "provider_error") return false;
  const status = (error as ProviderError).status;
  return !status || status === 401 || status === 403 || status >= 500;
}

/**
 * The length that is charged against the monthly minutes. The browser reports
 * it, so it is never accepted below what the file size allows.
 */
export function chargedAudioSeconds(claimed: number, bytes: number, type: string) {
  const mime = type.split(";")[0]?.trim().toLowerCase() ?? "";
  // The most bytes one second is expected to take in each format.
  const perSecond = mime.includes("wav") ? 200_000 : mime.includes("mp4") || mime.includes("mpeg") ? 24_000 : 8_000;
  return Math.min(
    HILI_MAX_AUDIO_SECONDS,
    Math.max(1, Math.round(claimed), Math.ceil(bytes / perSecond))
  );
}

/** The second model is tried only when enough time is left before the deadline. */
export async function transcribeHiliAudio(file: Blob, filename: string, deadline: number) {
  const model = transcribeModel();
  const left = () => Math.max(1_000, deadline - Date.now());
  try {
    return await requestHiliTranscription(file, filename, model, Math.min(34_000, left()));
  } catch (error) {
    const code = error instanceof Error ? error.message : "provider_error";
    if (code === "provider_quota" || model === "whisper-1" || left() < 10_000) throw error;
    return requestHiliTranscription(file, filename, "whisper-1", left());
  }
}

type UsageRow = {
  user_id: string;
  kind: string;
  report_session_id: string | null;
  audio_seconds: number | null;
  estimated_cost_agorot: number | null;
  error_code: string | null;
  created_at: string;
};

/** Used for the monthly message limit: the report limit times this number. */
const MESSAGES_PER_REPORT = 30;

export type HiliLimit = "account_limit" | "site_limit" | "message_limit" | "audio_limit";

/**
 * Check the monthly limits and write the request down in one database step,
 * before the provider is called. Parallel requests cannot pass the limit, and a
 * failed check stops the request instead of letting it through.
 */
export async function claimHiliRequest(request: {
  userId: string;
  kind: "chat" | "transcribe";
  reportKey: string;
  audioSeconds?: number;
  costAgorot: number;
}): Promise<{ limit: HiliLimit; eventId?: undefined } | { limit?: undefined; eventId: string }> {
  const { data, error } = await createAdminClient().rpc("hili_claim_request", {
    p_user_id: request.userId,
    p_kind: request.kind,
    p_report_key: request.reportKey,
    p_audio_seconds: request.audioSeconds ?? 0,
    p_cost_agorot: request.costAgorot,
    p_report_limit: hiliAccountReportLimit(),
    p_site_limit: hiliSiteReportLimit(),
    p_messages_per_report: MESSAGES_PER_REPORT,
    p_audio_limit_seconds: hiliAccountAudioMinutesLimit() * 60,
  });
  if (error) throw new Error(error.message);
  const row = (data as { status: string; event_id: string | null }[] | null)?.[0];
  if (row?.status === "ok" && row.event_id) return { eventId: row.event_id };
  if (!row || row.status === "ok") throw new Error("hili_claim_failed");
  return { limit: row.status as HiliLimit };
}

/** Correct a request that was already written down, after the provider answered. */
export async function updateHiliRequest(
  eventId: string,
  patch: {
    reportKey?: string;
    audioSeconds?: number;
    costAgorot?: number;
    errorCode?: string;
  }
) {
  const save = () => createAdminClient()
    .from("hili_usage_events")
    .update({
      ...(patch.reportKey === undefined ? {} : { report_session_id: patch.reportKey }),
      ...(patch.audioSeconds === undefined ? {} : { audio_seconds: patch.audioSeconds }),
      ...(patch.costAgorot === undefined ? {} : { estimated_cost_agorot: patch.costAgorot }),
      ...(patch.errorCode === undefined ? {} : { error_code: patch.errorCode.slice(0, 60) }),
    })
    .eq("id", eventId);
  let { error } = await save();
  // A failed request that stays written down would use up the allowance.
  if (error) ({ error } = await save());
  if (error) console.error("Hili usage update failed", error.message);
}

/** Take one report from the allowance, once, when Hili filled something in it. */
export async function countHiliReport(
  userId: string,
  reportKey: string
): Promise<HiliLimit | null> {
  const { data, error } = await createAdminClient().rpc("hili_count_report", {
    p_user_id: userId,
    p_report_key: reportKey,
    p_report_limit: hiliAccountReportLimit(),
    p_site_limit: hiliSiteReportLimit(),
    p_messages_per_report: MESSAGES_PER_REPORT,
  });
  if (error) throw new Error(error.message);
  return data === "account_limit" || data === "site_limit" ? data : null;
}

async function monthEvents() {
  if (!isAdminConfigured()) return { rows: [] as UsageRow[], schemaReady: false };
  const admin = createAdminClient();
  const { data, error } = await fetchAll((from, to) =>
    admin
      .from("hili_usage_events")
      .select(
        "user_id, kind, report_session_id, audio_seconds, estimated_cost_agorot, error_code, created_at"
      )
      .gte("created_at", monthStartIso())
      .order("created_at", { ascending: false })
      .range(from, to)
  );
  if (error) return { rows: [] as UsageRow[], schemaReady: false };
  return { rows: data as UsageRow[], schemaReady: true };
}

/** Every draft row is one report that was used from the monthly allowance. */
function draftCount(rows: UsageRow[]) {
  return rows.filter((row) => row.kind === "draft").length;
}

/** Recordings that were transcribed. A failed one does not use up minutes. */
function transcribed(rows: UsageRow[]) {
  return rows.filter((row) => row.kind === "transcribe" && !row.error_code);
}

export async function getAccountHiliUsage(userId: string): Promise<HiliAccountUsage> {
  const { data, error } = await createAdminClient().rpc("hili_month_usage", {
    p_user_id: userId,
  });
  if (error) throw new Error(error.message);
  const row = (data as { reports: number; audio_seconds: number }[] | null)?.[0];
  const reportsUsed = Number(row?.reports ?? 0);
  const reportsLimit = hiliAccountReportLimit();
  const audioSecondsUsed = Number(row?.audio_seconds ?? 0);
  const audioMinutesLimit = hiliAccountAudioMinutesLimit();
  return {
    reportsUsed,
    reportsLimit,
    reportsRemaining: Math.max(0, reportsLimit - reportsUsed),
    audioSecondsUsed,
    audioMinutesLimit,
    audioSecondsRemaining: Math.max(0, audioMinutesLimit * 60 - audioSecondsUsed),
    maxAudioSeconds: HILI_MAX_AUDIO_SECONDS,
  };
}

export async function getSiteHiliUsage(): Promise<HiliSiteUsage> {
  const { rows, schemaReady } = await monthEvents();
  const monthRequests = rows.filter((row) => row.kind === "chat" || row.kind === "transcribe").length;
  const monthRecordings = transcribed(rows).length;
  const monthAudioMinutes =
    transcribed(rows).reduce((sum, row) => sum + Number(row.audio_seconds ?? 0), 0) / 60;
  const monthDrafts = draftCount(rows);
  const estimatedCostAgorot = rows.reduce(
    (sum, row) => sum + Number(row.estimated_cost_agorot ?? 0),
    0
  );
  const siteReportsLimit = hiliSiteReportLimit();
  const alertPercent = hiliAlertPercent();
  const usedRatio = siteReportsLimit > 0 ? monthDrafts / siteReportsLimit : 0;
  const lastErrorRow = rows.find((row) => row.error_code);
  const provider = await getHiliProviderState();
  return {
    configured: provider.configured,
    available: provider.available,
    providerReason: provider.reason,
    schemaReady,
    monthRequests,
    monthRecordings,
    monthAudioMinutes: Math.round(monthAudioMinutes * 10) / 10,
    monthDrafts,
    estimatedCostAgorot,
    siteReportsLimit,
    siteReportsRemaining: Math.max(0, siteReportsLimit - monthDrafts),
    alertPercent,
    nearLimit: usedRatio * 100 >= alertPercent,
    quotaError: rows.some((row) => row.error_code === "provider_quota"),
    lastError: lastErrorRow?.error_code ?? null,
    updatedAt: new Date().toISOString(),
    accountReportsLimit: hiliAccountReportLimit(),
    accountAudioMinutesLimit: hiliAccountAudioMinutesLimit(),
    maxAudioSeconds: HILI_MAX_AUDIO_SECONDS,
  };
}
