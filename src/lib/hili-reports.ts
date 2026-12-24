import { reportToForm, type ReportForm } from "@/lib/report-form";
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
    /(?:ה)?(?:דוח|דח)\s+ה?אחרונ/.test(text) ||
    /האחרון שעשיתי|האחרון שמילאתי|האחרון שכתבתי/.test(text)
  );
}

function meaningfulSearchTokens(query: string) {
  return normalizeReportText(query)
    .split(" ")
    .map((token) => token.trim())
    .filter((token) => token.length >= 2 && !SEARCH_STOP_WORDS.has(token));
}

export function inferReportAction(message: string): HiliReportAction | null {
  const text = message.trim();
  if (!text) return null;
  if (/דוח חדש|להתחיל דוח|ליצור דוח|תתחילי דוח|תפתחי דוח חדש|מעון חדש/.test(text)) {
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
  return cards
    .map((card) => {
      const name = normalizeReportText(card.kindergartenName);
      const instructor = normalizeReportText(card.instructorName);
      const date = normalizeReportText(card.reportDate);
      const hay = `${name} ${instructor} ${date}`.trim();
      const matchedTokens = tokens.filter((token) => hay.includes(token)).length;
      const matched =
        matchedTokens > 0 ||
        (name && (hay.includes(q) || q.includes(name))) ||
        (instructor && q.includes(instructor)) ||
        (date && q.includes(date)) ||
        hay.includes(q);
      return { card, matched, matchedTokens };
    })
    .filter((item) => item.matched)
    .sort((a, b) => b.matchedTokens - a.matchedTokens)
    .map((item) => item.card)
    .slice(0, 12);
}

export function findOwnedReport(cards: HiliReportCard[], reportId: string) {
  if (!isReportId(reportId)) return null;
  return cards.find((card) => card.id === reportId) ?? null;
}

export function latestKindergartenReport(
  cards: HiliReportCard[],
  query: string
) {
  const matches = searchOwnHiliReports(cards, query);
  return matches[0] ?? null;
}

export function uniqueKindergartenCards(cards: HiliReportCard[]) {
  const seen = new Map<string, HiliReportCard>();
  for (const card of cards) {
    const name = card.kindergartenName.trim();
    if (!name) continue;
    const key = normalizeReportText(name);
    if (!seen.has(key)) seen.set(key, card);
  }
  return [...seen.values()];
}

export function matchKindergartenByName(cards: HiliReportCard[], name: string) {
  const query = normalizeReportText(name);
  if (!query) {
    return { status: "none" as const, cards: [] as HiliReportCard[] };
  }
  const unique = uniqueKindergartenCards(cards);
  const exact = unique.filter(
    (card) => normalizeReportText(card.kindergartenName) === query
  );
  const pool = exact.length
    ? exact
    : unique.filter((card) => {
        const saved = normalizeReportText(card.kindergartenName);
        return saved.includes(query) || query.includes(saved);
      });
  if (pool.length === 1) {
    const key = normalizeReportText(pool[0].kindergartenName);
    return {
      status: "existing" as const,
      cards: cards.filter(
        (card) => normalizeReportText(card.kindergartenName) === key
      ),
    };
  }
  if (pool.length > 1) {
    return { status: "ambiguous" as const, cards: pool };
  }
  return { status: "new" as const, cards: [] as HiliReportCard[] };
}

export function mentionedKindergarten(
  cards: HiliReportCard[],
  message: string
) {
  const text = normalizeReportText(message);
  if (!text) return null;
  const hits = uniqueKindergartenCards(cards).filter((card) => {
    const name = normalizeReportText(card.kindergartenName);
    return name.length >= 2 && text.includes(name);
  });
  return hits.length === 1 ? hits[0] : null;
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
