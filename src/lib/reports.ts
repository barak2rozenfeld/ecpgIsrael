import { createClient } from "@/lib/supabase/client";

/** Flat form payload produced by the report tool. */
export type ReportData = Record<string, string>;

export type ReportSummary = {
  id: string;
  kindergarten_name: string;
  instructor_name: string;
  report_date: string;
  created_at: string;
  updated_at: string;
};

export type Report = ReportSummary & { data: ReportData };

function denormalize(data: ReportData) {
  return {
    kindergarten_name: data.kindergartenName ?? "",
    instructor_name: data.instructorName ?? "",
    report_date: data.reportDate ?? "",
    data,
  };
}

/** List the current user's reports, newest first. RLS scopes to the owner. */
export async function listReports(): Promise<ReportSummary[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("reports")
    .select("id, kindergarten_name, instructor_name, report_date, created_at, updated_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as ReportSummary[]) ?? [];
}

/** Fetch a single report with its full form payload. */
export async function getReport(id: string): Promise<Report | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("reports")
    .select("id, kindergarten_name, instructor_name, report_date, created_at, updated_at, data")
    .eq("id", id)
    .single();
  if (error) throw error;
  return (data as Report) ?? null;
}

/** Create a new report for the current user. Returns the new id. */
export async function createReport(data: ReportData): Promise<string> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("not authenticated");

  const { data: profile } = await supabase
    .from("profiles")
    .select("org_id")
    .eq("id", user.id)
    .maybeSingle();

  const { data: row, error } = await supabase
    .from("reports")
    .insert({
      user_id: user.id,
      org_id: (profile?.org_id as string | null) ?? null,
      ...denormalize(data),
    })
    .select("id")
    .single();
  if (error) throw error;
  return (row as { id: string }).id;
}

/** Update an existing report. */
export async function updateReport(id: string, data: ReportData): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("not authenticated");
  const { error } = await supabase
    .from("reports")
    .update(denormalize(data))
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) throw error;
}

/** Delete a report. */
export async function deleteReport(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("reports").delete().eq("id", id);
  if (error) throw error;
}
