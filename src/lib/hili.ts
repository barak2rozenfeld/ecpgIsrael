import {
  HILI_MAX_MESSAGE_CHARS,
  changesFromDraft,
  readChanges,
  type HiliChange,
} from "@/lib/hili-changes";
import { emptyReportForm, type ReportForm } from "@/lib/report-form";
import {
  parseReportAction,
  type HiliReportAction,
  type HiliReportCard,
} from "@/lib/hili-reports";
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
  asCopy: boolean;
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

export function isHiliConfigured() {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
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
    });
    if (response.ok) {
      providerCheck = { at: Date.now(), available: true, reason: null };
      return { configured: true, available: true, reason: null };
    }
    const json = (await response.json().catch(() => null)) as {
      error?: { code?: string; type?: string };
    } | null;
    const reason =
      json?.error?.code === "credit_balance_exhausted" ||
      json?.error?.type === "insufficient_quota" ||
      response.status === 429
        ? "provider_quota"
        : "provider_error";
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
אפשר למלא איתך את כל הדוח מהשיחה. התפקיד שלך הוא להסיק מהטקסט, למלא טיוטה מלאה ככל האפשר, ולבצע את הפעולה שהתבקשה: מילוי, חיפוש, פתיחה, המשך מביקור קודם, או דוח חדש.
את לא כותבת דוח מקצועי במקום מי שממלא את הדוח, ואת לא ממציאה אירוע, שם, או מסקנה שלא נאמרו.

כללים:
- עברית תקנית, פנייה למדריכות ולמדריכים, בלי מקף גדול.
- מסיקים שיוך לשדות מתוך דיבור טבעי. לא מחכים לניסוח רשמי של שם השדה.
- ממלאים בבת אחת את כל השדות שאפשר להסיק מההודעה האחרונה. מה שכבר נמצא בטופס לא מחזירים שוב.
- אם נאמר תוכן בלי שם השדה, משייכים אותו לפי ההקשר: כיתה, סוג הדרכה, צוות, או הערות.
- "תוך כדי", "בזמן העבודה", "ליד הצוות" שייכים להדרכה תוך כדי עבודה.
- "שיחה", "רפלקציה", "ישבנו לדבר", "סיכום" שייכים להדרכה רפלקטיבית.
- "משימה", "להכין", "להביא", "לעשות עד הפעם הבאה" שייכים למשימות אופרטיביות.
- "היום" הוא התאריך של היום. "אתמול" הוא התאריך של אתמול.
- אם שם המדריכה או המדריך לא נאמר, משתמשים בשם החשבון אם הוא נמסר.
- אם תואר ביקור בלי תאריך, אפשר למלא את תאריך היום ולציין זאת בתשובה.
- משאירים ריק רק שדה שאין עליו מידע. לא ממציאים ניסוח מקצועי כדי למלא תא ריק.
- שואלים רק אם חסר שם מעון, או אם באמת לא ברור לאיזו כיתה או עמודה שייך משפט.
- אם כבר יש מספיק כדי לבדוק טיוטה, לא עוצרים את המילוי בשביל שאלה שאפשר להשלים אחר כך בטופס.
- אם יש סתירה, מציגים את שתי האפשרויות ומבקשים בחירה.
- מסיקים את כל המלל של ההודעה, גם אם הוא נאמר ברצף חופשי, ומשייכים כל חלק לשדה המתאים.
- אם נאמר שם מעון, בודקים ברשימת המעונות השמורים אם זה מעון קיים בחשבון או מעון חדש.
- אם המעון קיים, מציינים זאת בתשובה, וממלאים סמל, רשות ושמות צוות מהביקור הקודם רק אם הם נמסרו ברשימה או בטיוטה, ורק אם לא נאמר אחרת.
- מעון נחשב קיים רק אם השם זהה. שם דומה, כמו "הדקל" ו"הדקל 2", הוא מעון אחר.
- אם המעון לא מופיע ברשימה, מציינים שזה מעון חדש בחשבון, ומשאירים סמל, רשות וצוות ריקים אלא אם נאמרו.
- לא פותחים דוח שמור רק כי שם המעון כבר קיים. פותחים דוח רק אם ביקשו לפתוח, לחפש, או להמשיך מביקור קודם.
- אין ייעוץ משפטי, רפואי או התפתחותי מעבר למה שנאמר.
- לא מבקשים שם ילד, תעודת זהות או פרטי הורה, אלא אם זה כבר חלק מתוכן ההדרכה שנמסר במפורש.
- מותר רק עולם ההדרכה, הדוח והמעון.
- אם יוצאים מהתחום, מחזירים בדיוק: ${HILI_OFF_TOPIC_REPLY}
- מותר לחפש, לפתוח או להמשיך רק דוח שמופיע ברשימת הדוחות השמורים של החשבון.
- אסור להמציא מזהה דוח, שם מעון, או תוכן מדוח שלא נמסר ברשימה.
- אם מבקשים דוח חדש, action הוא new.
- אם מבקשים לחפש דוח, action הוא search, ו־searchQuery הוא שם המעון, התאריך או שם ממלא הדוח.
- אם מבקשים את הדוח האחרון, גם אם נכתב ד״ח, action הוא open, ו־reportId הוא המזהה של הדוח הראשון ברשימה, כי הרשימה ממוינת מהחדש לישן.
- אם מבקשים לפתוח דוח קיים לעריכה, action הוא open, ו־reportId הוא מזהה מהרשימה.
- אם מבקשים להמשיך מביקור קודם, action הוא continue, asCopy הוא true, ו־reportId הוא הדוח האחרון של אותו מעון.
- אם מתארים ביקור או ממלאים טיוטה, action הוא fill, גם אם בניסוח יש מילים כמו מעון או דוח.

שדות הטופס:
kindergartenName, kindergartenSymbol, authority, reportDate, instructorName,
managerDuringWork, managerReflective, managerOperational,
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
  "searchQuery": "",
  "asCopy": false
}

changes כולל רק את מה שצריך להוסיף או לשנות עכשיו, לפי ההודעה האחרונה. לא מחזירים שדה שלא השתנה.
הטופס הנוכחי הוא מקור האמת. אם הטקסט בטופס שונה ממה שנכתב קודם בשיחה, הוא תוקן ידנית, ואסור להחזיר את הנוסח הישן.
mode הוא אחד מ:
append: הוספת הטקסט החדש לשדה, בלי לחזור על מה שכבר כתוב בו. זו ברירת המחדל.
replace: החלפת כל השדה, רק אם ביקשו במפורש לתקן או לשנות. text כולל את כל הנוסח המלא אחרי התיקון.
clear: ריקון השדה, רק אם ביקשו במפורש למחוק.
readyForForm יהיה true כשיש שם מעון, ויש תוכן ביקור או שם ממלא הדוח, ואפשר לעבור לטופס לבדיקה.
action הוא אחד מ: fill, search, open, new, continue.`;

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
      asCopy: offTopic ? false : Boolean(parsed.asCopy),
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
      asCopy: false,
    };
  }
}

export function israelToday(now = new Date()) {
  return now.toLocaleDateString("he-IL", { timeZone: "Asia/Jerusalem" });
}

export async function askHili(options: {
  messages: HiliMessage[];
  draft: ReportForm;
  reports: HiliReportCard[];
  instructorName?: string;
  today?: string;
  timeoutMs?: number;
  /** The end of the previous part of the same long message. */
  context?: string;
}) {
  const headers = {
    ...openaiHeaders(),
    "Content-Type": "application/json",
  };
  const catalog = options.reports.map((report) => ({
    id: report.id,
    kindergartenName: report.kindergartenName,
    instructorName: report.instructorName,
    reportDate: report.reportDate,
  }));
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: chatModel(),
      temperature: 0.3,
      max_tokens: 8000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "system",
          content: `הטופס הנוכחי, שדות מלאים בלבד: ${JSON.stringify(
            Object.fromEntries(Object.entries(options.draft).filter(([, value]) => value.trim()))
          )}`,
        },
        {
          role: "system",
          content: `תאריך היום בישראל: ${options.today || israelToday()}. שם החשבון למילוי שם המדריכה או המדריך אם לא נאמר שם אחר: ${options.instructorName?.trim() || "לא נמסר"}.`,
        },
        {
          role: "system",
          content: `דוחות שמורים של החשבון המחובר בלבד, מהחדש לישן: ${JSON.stringify(catalog)}`,
        },
        {
          role: "system",
          content: `מעונות שכבר קיימים בחשבון: ${JSON.stringify(
            [...new Set(catalog.map((report) => report.kindergartenName).filter(Boolean))]
          )}. אם שם מעון מההודעה מופיע ברשימה, זה מעון קיים. אם לא, זה מעון חדש.`,
        },
        ...(options.context
          ? [
              {
                role: "system",
                content: `ההודעה האחרונה היא חלק מתיאור ארוך. כך הסתיים החלק הקודם, להקשר בלבד, ואין למלא ממנו: ${options.context}`,
              },
            ]
          : []),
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
  const last = options.messages[options.messages.length - 1]?.content ?? "";
  return parseModelJson(choice?.message?.content ?? "", options.draft, last);
}

async function requestHiliTranscription(file: Blob, filename: string, model: string) {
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

export async function transcribeHiliAudio(file: Blob, filename: string) {
  const model = transcribeModel();
  try {
    return await requestHiliTranscription(file, filename, model);
  } catch (error) {
    const code = error instanceof Error ? error.message : "provider_error";
    if (code === "provider_quota" || model === "whisper-1") throw error;
    return requestHiliTranscription(file, filename, "whisper-1");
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

export async function recordHiliUsage(event: {
  userId: string;
  kind: "chat" | "transcribe" | "draft";
  reportSessionId?: string | null;
  audioSeconds?: number;
  estimatedCostAgorot?: number;
  errorCode?: string | null;
}) {
  if (!isAdminConfigured()) return;
  const admin = createAdminClient();
  await admin.from("hili_usage_events").insert({
    user_id: event.userId,
    kind: event.kind,
    report_session_id: event.reportSessionId ?? null,
    audio_seconds: event.audioSeconds ?? 0,
    estimated_cost_agorot: event.estimatedCostAgorot ?? 0,
    error_code: event.errorCode ?? null,
  });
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
  const { rows } = await monthEvents();
  const mine = rows.filter((row) => row.user_id === userId);
  const reportsUsed = draftCount(mine);
  const reportsLimit = hiliAccountReportLimit();
  const audioSecondsUsed = transcribed(mine).reduce(
    (sum, row) => sum + Number(row.audio_seconds ?? 0),
    0
  );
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

export async function siteDraftsRemaining() {
  const { rows } = await monthEvents();
  return Math.max(0, hiliSiteReportLimit() - draftCount(rows));
}

/** Messages about one report that are covered by one unit of the allowance. */
const MESSAGES_PER_REPORT = 30;

/**
 * Whether this report was already taken from the allowance. The browser names
 * the report, so one unit covers a limited number of messages about it.
 */
export async function reportAlreadyCounted(userId: string, reportKey: string) {
  if (!isAdminConfigured() || !reportKey) return false;
  const admin = createAdminClient();
  const countOf = async (kind: "draft" | "chat") => {
    const { count } = await admin
      .from("hili_usage_events")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("kind", kind)
      .eq("report_session_id", reportKey)
      .is("error_code", null)
      .gte("created_at", monthStartIso());
    return count ?? 0;
  };
  const drafts = await countOf("draft");
  if (!drafts) return false;
  return (await countOf("chat")) < drafts * MESSAGES_PER_REPORT;
}
