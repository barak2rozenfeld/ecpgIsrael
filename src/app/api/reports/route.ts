import { NextResponse } from "next/server";
import { upsertSavedKindergarten } from "@/lib/kindergartens";
import { getPlanFeatures } from "@/lib/plan-access";
import { normalizeReportData, reportToForm } from "@/lib/report-form";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/user";

type ReportData = Record<string, string>;

function denormalize(data: ReportData) {
  const form = normalizeReportData(data);
  return {
    kindergarten_name: form.kindergartenName ?? "",
    instructor_name: form.instructorName ?? "",
    report_date: form.reportDate ?? "",
    data: form,
  };
}

export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "יש להתחבר" }, { status: 401 });

  const features = await getPlanFeatures();
  if (!features.canAccessHistory) {
    return NextResponse.json(
      {
        error:
          features.plan === "none"
            ? "כדי לפתוח דוחות שמורים צריך מנוי פעיל."
            : "הדוחות שלי זמינים במסלול מקצועי ובמסלול ארגוני",
      },
      { status: 403 }
    );
  }

  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "השמירה עדיין לא הופעלה" }, { status: 500 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("reports")
    .select("id, kindergarten_name, instructor_name, report_date, created_at, updated_at, data")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({
    reports: (data ?? []).map((report) => ({
      ...report,
      data: reportToForm(report),
    })),
  });
}

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "יש להתחבר" }, { status: 401 });

  const features = await getPlanFeatures();
  if (!features.canSaveHistory) {
    return NextResponse.json(
      {
        error:
          features.plan === "none"
            ? "כדי לשמור דוח צריך מנוי פעיל."
            : "שמירת דוחות זמינה במסלול מקצועי ובמסלול ארגוני",
      },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as
    | { id?: string; data?: ReportData }
    | null;
  const data = body?.data;
  if (!data || typeof data !== "object") {
    return NextResponse.json({ error: "חסרים פרטי הדוח" }, { status: 400 });
  }

  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "השמירה עדיין לא הופעלה" }, { status: 500 });
  }

  const admin = createAdminClient();
  if (body?.id) {
    const { data: updated, error } = await admin
      .from("reports")
      .update(denormalize(data))
      .eq("id", body.id)
      .eq("user_id", user.id)
      .select("id");
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    if (!updated?.length) {
      return NextResponse.json({ error: "הדוח לא נמצא" }, { status: 404 });
    }
    await upsertSavedKindergarten(user.id, normalizeReportData(data));
    return NextResponse.json({ id: body.id });
  }

  const { getOrgMembership } = await import("@/lib/org");
  const membership = await getOrgMembership();
  const { data: row, error } = await admin
    .from("reports")
    .insert({
      user_id: user.id,
      org_id: membership?.orgId ?? null,
      ...denormalize(data),
    })
    .select("id")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  await upsertSavedKindergarten(user.id, normalizeReportData(data));
  return NextResponse.json({ id: row.id });
}
