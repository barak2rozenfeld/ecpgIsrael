import { NextResponse } from "next/server";
import { getOrgMembership } from "@/lib/org";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/user";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "יש להתחבר" }, { status: 401 });
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "לוח הבקרה עדיין לא הופעל" }, { status: 500 });
  }

  const membership = await getOrgMembership();
  if (!membership) {
    return NextResponse.json({ error: "אין שיוך לארגון" }, { status: 403 });
  }

  const { id } = await params;
  const admin = createAdminClient();
  const { data: report, error } = await admin
    .from("reports")
    .select("id, user_id, kindergarten_name, instructor_name, report_date, created_at, data")
    .eq("id", id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (!report) return NextResponse.json({ error: "הדוח לא נמצא" }, { status: 404 });

  const { data: owner } = await admin
    .from("profiles")
    .select("org_id")
    .eq("id", report.user_id)
    .maybeSingle();
  if (owner?.org_id !== membership.orgId) {
    return NextResponse.json({ error: "הדוח לא נמצא" }, { status: 404 });
  }
  if (membership.role !== "admin" && report.user_id !== user.id) {
    return NextResponse.json({ error: "אין הרשאה לצפות בדוח הזה" }, { status: 403 });
  }

  return NextResponse.json({ report });
}
