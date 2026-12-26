import {
  kindergartenKey,
  reportToForm,
  sameKindergarten,
  type ReportForm,
} from "@/lib/report-form";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

export const HILI_REPORT_CATALOG_LIMIT = 80;

export type HiliReportAction = "fill" | "search" | "open" | "new" | "continue";

export type HiliReportCard = {
  id: string;
  kindergartenName: string;
  instructorName: string;
  reportDate: string;
};

export type HiliOpenedReport = {
  id: string;
  kindergarten_name: string;
  instructor_name: string;
  report_date: string;
  created_at: string;
  updated_at: string;
  data: ReportForm;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ACTIONS = new Set<HiliReportAction>([
  "fill",
  "search",
  "open",
  "new",
  "continue",
]);

export function isReportId(value: string) {
  return UUID_RE.test(value);
}

export function parseReportAction(value: unknown): HiliReportAction {
  return typeof value === "string" && ACTIONS.has(value as HiliReportAction)
    ? (value as HiliReportAction)
    : "fill";
}

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function normalizeReportText(value: string) {
  return normalize(value).replace(/[״"'`׳]/g, "");
}

const SEARCH_STOP_WORDS = new Set([
  "הילי",
  "היי",
  "הייה",
  "בבקשה",
  "תמצאי",
  "תמצא",
  "חפשי",
  "חפש",
  "תחפשי",
  "תחפש",
  "חיפוש",
  "את",
  "לי",
  "שלי",
  "של",
  "דוח",
  "הדוח",
  "דח",
  "הדח",
  "דוחות",
  "הדוחות",
  "אחרון",
  "האחרון",
  "אחרונה",
  "האחרונה",
  "שעשיתי",
  "שמילאתי",
  "שכתבתי",
  "אפשר",
  "נא",
  "תביאי",
  "תביא",
  "תציגי",
  "תציג",
  "תפתחי",
  "תפתח",
  // מילות הקשר כלליות שאינן שם מעון, תאריך, או שם ממלא
  "במערכת",
  "במחשב",
  "שלנו",
  "שלכם",
  "שלהם",
  "שמילאתי",
  "שרשמתי",
  "שיצרתי",
  "שפתחתי",
  "שנשמר",
  "שנשמרה",
  "הכי",
  "ביותר",
  "בחשבון",
  "שלהם",
]);

export function wantsRecentReportList(message: string) {
  const text = normalizeReportText(message);
  return /הדוחות האחרונ|כל הדוחות|רשימת דוחות|חיפוש דוח שמור|הציגי את הדוחות|הדוחות שלי/.test(
    text
  );
}

export function wantsLatestReport(message: string) {
  const text = normalizeReportText(message);
  if (!text || wantsRecentReportList(text)) return false;
  return (
    // "אחרון" ends in a final nun, and "אחרונה" does not.
    /(?:ה)?(?:דוח|דח)\s+ה?אחרו[ןנ]/.test(text) ||
    /האחרון שעשיתי|האחרון שמילאתי|האחרון שכתבתי/.test(text)
  );
}

function meaningfulSearchTokens(query: string) {
  return normalizeReportText(query)
    .split(" ")
    .map((token) => token.trim())
    .filter((token) => token.length >= 2 && !SEARCH_STOP_WORDS.has(token));
}

/** "דוח חדש" said directly. A new kindergarten alone does not mean a new report. */
export function asksForNewReport(message: string) {
  if (/(?:לא|בלי|אל)\s+(?:\S+\s+)?דוח חדש/.test(message)) return false;
  return /דוח חדש|להתחיל דוח|ליצור דוח|תתחילי דוח|תפתחי דוח חדש/.test(message);
}

export function inferReportAction(message: string): HiliReportAction | null {
  const text = message.trim();
  if (!text) return null;
  if (asksForNewReport(text) || /מעון חדש/.test(text)) {
    return "new";
  }
  if (/המשך מביקור|ביקור קודם|מהביקור האחרון|מעון קיים/.test(text)) {
    return "continue";
  }
  if (wantsLatestReport(text)) {
    return "open";
  }
  if (wantsRecentReportList(text)) {
    return "search";
  }
  if (/תפתח|לפתוח|תציג את הדוח|תביא את הדוח|תשחזר|דוח קיים|דוח קודם/.test(text)) {
    return "open";
  }
  if (/חפש|תחפש|חיפוש|איזה דוח|הדוחות האחרונ|יש דוח|תמצא|תמצאי|הציגי את הדוחות/.test(text)) {
    return "search";
  }
  return null;
}

export function looksLikeVisitDescription(message: string) {
  return /כיתה|הדרכה|צוות|פעוט|תינוק|מנהלת|בוגרים|מעורבת|רפלקטיב|מעון|ביקור|דיברנו|עבדנו|היום|אתמול|סיפר|תצפית/.test(
    message
  );
}

export async function listOwnHiliReports(userId: string): Promise<HiliReportCard[]> {
  if (!isAdminConfigured()) return [];
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("reports")
    .select("id, kindergarten_name, instructor_name, report_date")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(HILI_REPORT_CATALOG_LIMIT);
  if (error || !data) return [];
  return data.map((row) => ({
    id: String(row.id),
    kindergartenName: String(row.kindergarten_name ?? "").trim(),
    instructorName: String(row.instructor_name ?? "").trim(),
    reportDate: String(row.report_date ?? "").trim(),
  }));
}

export function searchOwnHiliReports(cards: HiliReportCard[], query: string) {
  if (wantsRecentReportList(query)) return cards.slice(0, 8);
  const q = normalizeReportText(query);
  if (!q) return cards.slice(0, 8);
  const tokens = meaningfulSearchTokens(query);
  if (wantsLatestReport(query) && !tokens.length) return cards.slice(0, 1);
  if (!tokens.length) return cards.slice(0, 8);
  const matched = cards
    .map((card) => {
      const name = normalizeReportText(card.kindergartenName);
      const instructor = normalizeReportText(card.instructorName);
      const date = normalizeReportText(card.reportDate);
      const hay = `${name} ${instructor} ${date}`.trim();
      const matchedTokens = tokens.filter((token) => hay.includes(token)).length;
      const isMatch =
        matchedTokens > 0 ||
        (name && (hay.includes(q) || q.includes(name))) ||
        (instructor && q.includes(instructor)) ||
        (date && q.includes(date)) ||
        hay.includes(q);
      return { card, isMatch, matchedTokens };
    })
    .filter((item) => item.isMatch)
    .sort((a, b) => b.matchedTokens - a.matchedTokens)
    .map((item) => item.card)
    .slice(0, 12);
  // כשמבקשים "הדוח האחרון" ואין התאמה לפי שם – מחזירים את הדוח האחרון ברשימה
  if (!matched.length && wantsLatestReport(query)) return cards.slice(0, 1);
  return matched;
}

export function findOwnedReport(cards: HiliReportCard[], reportId: string) {
  if (!isReportId(reportId)) return null;
  return cards.find((card) => card.id === reportId) ?? null;
}

/** The latest report of exactly this kindergarten. The cards are newest first. */
export function latestKindergartenReport(cards: HiliReportCard[], name: string) {
  return cards.find((card) => sameKindergarten(card.kindergartenName, name)) ?? null;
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
 * Only the same name is an existing kindergarten. "הדקל" and "הדקל 2" are two
 * kindergartens, so a similar name is only mentioned and never filled from.
 */
export function matchKindergartenByName(cards: HiliReportCard[], name: string) {
  const query = kindergartenKey(name);
  if (!query) {
    return { status: "none" as const, cards: [] as HiliReportCard[] };
  }
  const exact = cards.filter((card) => sameKindergarten(card.kindergartenName, name));
  if (exact.length) return { status: "existing" as const, cards: exact };
  const similar = uniqueKindergartenCards(cards).filter((card) => {
    const saved = kindergartenKey(card.kindergartenName);
    return saved.includes(query) || query.includes(saved);
  });
  return similar.length
    ? { status: "similar" as const, cards: similar }
    : { status: "new" as const, cards: [] as HiliReportCard[] };
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * The saved kindergarten that the message names, as whole words. A number right
 * after the name is part of another name. The longest name wins, so "הדקל הצפוני"
 * is not read as "הדקל".
 */
export function mentionedKindergarten(cards: HiliReportCard[], message: string) {
  const text = normalizeReportText(message);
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

export async function loadOwnHiliReport(
  userId: string,
  reportId: string
): Promise<HiliOpenedReport | null> {
  if (!isAdminConfigured() || !isReportId(reportId)) return null;
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("reports")
    .select("id, kindergarten_name, instructor_name, report_date, created_at, updated_at, data")
    .eq("id", reportId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    id: String(data.id),
    kindergarten_name: String(data.kindergarten_name ?? ""),
    instructor_name: String(data.instructor_name ?? ""),
    report_date: String(data.report_date ?? ""),
    created_at: String(data.created_at ?? ""),
    updated_at: String(data.updated_at ?? ""),
    data: reportToForm(data),
  };
}
