import { NextResponse } from "next/server";
import { getPlanFeatures } from "@/lib/plan-access";
import { reportToForm } from "@/lib/report-form";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/user";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

  const { id } = await params;
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "השמירה עדיין לא הופעלה" }, { status: 500 });
  }
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("reports")
    .select("id, kindergarten_name, instructor_name, report_date, created_at, updated_at, data")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "לא ניתן לטעון את הדוח כרגע." },
      { status: 500 }
    );
  }
  if (!data) return NextResponse.json({ error: "הדוח לא נמצא" }, { status: 404 });
  return NextResponse.json({
    report: {
      ...data,
      data: reportToForm(data),
    },
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "יש להתחבר" }, { status: 401 });

  const features = await getPlanFeatures();
  if (!features.canAccessHistory) {
    return NextResponse.json(
      { error: "מחיקת דוחות זמינה לדוחות שמורים בחשבון" },
      { status: 403 }
    );
  }

  const { id } = await params;
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "השמירה עדיין לא הופעלה" }, { status: 500 });
  }
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("reports")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id");
  if (error) {
    return NextResponse.json(
      { error: "לא ניתן למחוק את הדוח כרגע." },
      { status: 500 }
    );
  }
  if (!data?.length) {
    return NextResponse.json({ error: "הדוח לא נמצא" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
