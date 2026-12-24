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

export function inferReportAction(message: string): HiliReportAction | null {
  const text = message.trim();
  if (!text) return null;
  if (/דוח חדש|להתחיל דוח|ליצור דוח|תתחילי דוח|תפתחי דוח חדש|מעון חדש/.test(text)) {
    return "new";
  }
  if (/המשך מביקור|ביקור קודם|מהביקור האחרון|מעון קיים/.test(text)) {
    return "continue";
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
  return /כיתה|הדרכה|צוות|פעוט|תינוק|מנהלת|בוגרים|מעורבת|רפלקטיב/.test(message);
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
  const q = normalize(query);
  if (!q) return cards.slice(0, 8);
  return cards
    .filter((card) => {
      const name = normalize(card.kindergartenName);
      const instructor = normalize(card.instructorName);
      const date = normalize(card.reportDate);
      const hay = `${name} ${instructor} ${date}`.trim();
      return (
        (name && (hay.includes(q) || q.includes(name))) ||
        (instructor && q.includes(instructor)) ||
        (date && q.includes(date)) ||
        hay.includes(q)
      );
    })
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
