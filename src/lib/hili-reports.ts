import type { HiliContent, HiliReportAction, HiliReportCard } from "@/lib/hili-search";
import { uniqueKindergartenCards } from "@/lib/hili-search";
import {
  kindergartenKey,
  reportToForm,
  sameKindergarten,
  type ReportForm,
} from "@/lib/report-form";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

export type { HiliReportAction, HiliReportCard };

export const HILI_REPORT_CATALOG_LIMIT = 80;
/** How far back a search on the server goes. */
const SEARCH_LIMIT = 300;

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
  "export",
  "visit",
]);

export function isReportId(value: string) {
  return UUID_RE.test(value);
}

export function parseReportAction(value: unknown): HiliReportAction {
  return typeof value === "string" && ACTIONS.has(value as HiliReportAction)
    ? (value as HiliReportAction)
    : "fill";
}

export function looksLikeVisitDescription(message: string) {
  return /כיתה|הדרכה|צוות|פעוט|תינוק|מנהלת|בוגרים|מעורבת|רפלקטיב|מעון|ביקור|דיברנו|עבדנו|היום|אתמול|סיפר|תצפית/.test(
    message
  );
}

function toCard(row: Record<string, unknown>): HiliReportCard {
  return {
    id: String(row.id),
    kindergartenName: String(row.kindergarten_name ?? "").trim(),
    instructorName: String(row.instructor_name ?? "").trim(),
    reportDate: String(row.report_date ?? "").trim(),
  };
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
  return data.map(toCard);
}

/** The reports with their content, for a search that runs on the server only. */
export async function loadOwnHiliContent(userId: string) {
  const content = new Map<string, HiliContent>();
  if (!isAdminConfigured()) return { cards: [] as HiliReportCard[], content };
  const { data, error } = await createAdminClient()
    .from("reports")
    .select("id, kindergarten_name, instructor_name, report_date, created_at, data")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(SEARCH_LIMIT);
  if (error || !data) throw new Error("search_failed");
  for (const row of data) {
    content.set(String(row.id), { form: reportToForm(row), createdAt: String(row.created_at ?? "") });
  }
  return { cards: data.map(toCard), content };
}

export function findOwnedReport(cards: HiliReportCard[], reportId: string) {
  if (!isReportId(reportId)) return null;
  return cards.find((card) => card.id === reportId) ?? null;
}

/** The latest report of exactly this kindergarten. The cards are newest first. */
export function latestKindergartenReport(cards: HiliReportCard[], name: string) {
  return cards.find((card) => sameKindergarten(card.kindergartenName, name)) ?? null;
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
