import { NextResponse } from "next/server";
import { upsertSavedKindergarten } from "@/lib/kindergartens";
import { getPlanFeatures } from "@/lib/plan-access";
import { normalizeReportData, reportToForm } from "@/lib/report-form";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { getUser } from "@/lib/supabase/user";

type ReportData = Record<string, string>;

/** Far above a long report, and small enough to keep the lists fast. */
const MAX_REPORT_CHARS = 200_000;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function denormalize(data: ReportData) {
  const form = normalizeReportData(data);
  return {
    kindergarten_name: form.kindergartenName ?? "",
    instructor_name: form.instructorName ?? "",
    report_date: form.reportDate ?? "",
    data: form,
  };
}

function saveFailed(message: string) {
  console.error("report save failed", message);
  return NextResponse.json(
    { error: "שמירת הדוח נכשלה. אפשר לנסות שוב." },
    { status: 500 }
  );
}

/** The kindergarten list is a convenience, so it never fails a saved report. */
async function rememberKindergarten(userId: string, data: ReportData) {
  try {
    await upsertSavedKindergarten(userId, normalizeReportData(data));
  } catch (error) {
    console.error("saved kindergarten update failed", (error as Error).message);
  }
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
  const { data, error } = await fetchAll((from, to) =>
    admin
      .from("reports")
      .select("id, kindergarten_name, instructor_name, report_date, created_at, updated_at, data")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .range(from, to)
  );

  if (error) {
    return NextResponse.json(
      { error: "לא ניתן לטעון את הדוחות כרגע." },
      { status: 500 }
    );
  }
  return NextResponse.json({
    reports: data.map((report) => ({
      ...report,
      data: reportToForm(report),
    })),
  });
}

/**
 * Save one report.
 *
 * The browser creates the id, so repeating a request whose response was lost
 * never creates a second report. `baseUpdatedAt` is the version the text was
 * edited from. When the stored report is newer, nothing is overwritten and the
 * stored version is returned with status 409.
 */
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

  const body = (await request.json().catch(() => null)) as {
    id?: unknown;
    data?: ReportData;
    isNew?: unknown;
    baseUpdatedAt?: unknown;
    userId?: unknown;
  } | null;
  const data = body?.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return NextResponse.json({ error: "חסרים פרטי הדוח" }, { status: 400 });
  }
  if (JSON.stringify(data).length > MAX_REPORT_CHARS) {
    return NextResponse.json(
      { error: "הדוח ארוך מדי לשמירה. אפשר לקצר אותו או לחלק לשני דוחות." },
      { status: 413 }
    );
  }
  if (body?.userId && body.userId !== user.id) {
    return NextResponse.json(
      { error: "החשבון המחובר השתנה. צריך לרענן את העמוד לפני שממשיכים." },
      { status: 403 }
    );
  }
  const id = typeof body?.id === "string" && body.id ? body.id : null;
  if (id && !UUID_RE.test(id)) {
    return NextResponse.json({ error: "מזהה הדוח אינו תקין" }, { status: 400 });
  }
  const isNew = !id || body?.isNew === true;
  const baseUpdatedAt =
    typeof body?.baseUpdatedAt === "string" ? body.baseUpdatedAt : null;

  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "השמירה עדיין לא הופעלה" }, { status: 500 });
  }
  const admin = createAdminClient();

  async function conflictOrMissing(reportId: string) {
    const { data: stored, error } = await admin
      .from("reports")
      .select("kindergarten_name, instructor_name, report_date, updated_at, data")
      .eq("id", reportId)
      .eq("user_id", user!.id)
      .maybeSingle();
    if (error) return saveFailed(error.message);
    if (!stored) {
      return NextResponse.json({ error: "הדוח לא נמצא" }, { status: 404 });
    }
    return NextResponse.json(
      {
        error: "הדוח נערך גם במקום אחר, ולכן לא נשמר מעליו.",
        conflict: { updatedAt: stored.updated_at, data: reportToForm(stored) },
      },
      { status: 409 }
    );
  }

  if (id && !isNew) {
    let update = admin
      .from("reports")
      .update(denormalize(data))
      .eq("id", id)
      .eq("user_id", user.id);
    if (baseUpdatedAt) update = update.eq("updated_at", baseUpdatedAt);
    const { data: updated, error } = await update.select("id, updated_at");
    if (error) return saveFailed(error.message);
    if (!updated?.length) return conflictOrMissing(id);
    await rememberKindergarten(user.id, data);
    return NextResponse.json({ id, updatedAt: updated[0].updated_at });
  }

  const { getOrgMembership } = await import("@/lib/org");
  const membership = await getOrgMembership();
  const { data: row, error } = await admin
    .from("reports")
    .insert({
      ...(id ? { id } : {}),
      user_id: user.id,
      org_id: membership?.orgId ?? null,
      ...denormalize(data),
    })
    .select("id, updated_at")
    .single();

  if (error) {
    // The same id is already stored, so an earlier request did arrive.
    if (id && error.code === "23505") return conflictOrMissing(id);
    return saveFailed(error.message);
  }
  await rememberKindergarten(user.id, data);
  return NextResponse.json({ id: row.id, updatedAt: row.updated_at });
}
