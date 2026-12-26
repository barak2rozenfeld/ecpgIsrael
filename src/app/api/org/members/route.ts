import { NextResponse } from "next/server";
import { hebrewError } from "@/lib/hebrew-error";
import { getOrgMembership } from "@/lib/org";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/user";

export async function PATCH(request: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "יש להתחבר" }, { status: 401 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "ניהול הצוות עדיין לא הופעל" }, { status: 500 });
  }
  const membership = await getOrgMembership();
  if (!membership || membership.role !== "admin") {
    return NextResponse.json({ error: "אין הרשאה" }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as {
    userId?: string;
    role?: "admin" | "guide";
  } | null;
  if (!body?.userId || (body.role !== "admin" && body.role !== "guide")) {
    return NextResponse.json({ error: "חסרים פרטי העדכון" }, { status: 400 });
  }
  if (body.userId === user.id && body.role !== "admin") {
    return NextResponse.json(
      { error: "אי אפשר להוריד מכאן את הרשאת הניהול של החשבון הנוכחי" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({ role: body.role })
    .eq("id", body.userId)
    .eq("org_id", membership.orgId);
  if (error) {
    console.error("org member update failed", error.message);
    return NextResponse.json(
      { error: hebrewError(error, "עדכון הצוות נכשל. אפשר לנסות שוב.") },
      { status: 400 }
    );
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "יש להתחבר" }, { status: 401 });
  }
  const membership = await getOrgMembership();
  if (!membership || membership.role !== "admin") {
    return NextResponse.json({ error: "אין הרשאה" }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { userId?: string } | null;
  if (!body?.userId) {
    return NextResponse.json({ error: "חסר חשבון" }, { status: 400 });
  }
  if (body.userId === user.id) {
    return NextResponse.json(
      { error: "אי אפשר להסיר מכאן את החשבון הנוכחי מהארגון" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({ org_id: null, role: "guide", tier: "guide" })
    .eq("id", body.userId)
    .eq("org_id", membership.orgId);
  if (error) {
    console.error("org member update failed", error.message);
    return NextResponse.json(
      { error: hebrewError(error, "עדכון הצוות נכשל. אפשר לנסות שוב.") },
      { status: 400 }
    );
  }
  return NextResponse.json({ ok: true });
}
