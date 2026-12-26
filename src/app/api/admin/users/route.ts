import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/admin";
import {
  isCrmKindOverride,
  normalizeCrmNote,
  resolveCrmKind,
} from "@/lib/crm";
import { normalizeFullName, normalizePhone } from "@/lib/phone";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

export async function PATCH(request: Request) {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return NextResponse.json({ error: "אין הרשאה" }, { status: 403 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "חסר מפתח ניהול של Supabase" }, { status: 500 });
  }

  const body = (await request.json().catch(() => null)) as {
    userId?: string;
    kind?: string;
    note?: string;
    phone?: string;
    fullName?: string;
  } | null;

  const userId = (body?.userId ?? "").trim();
  if (!userId) {
    return NextResponse.json({ error: "חסר מזהה משתמש" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: authUser, error: authError } = await admin.auth.admin.getUserById(userId);
  if (authError || !authUser.user) {
    return NextResponse.json({ error: "המשתמש לא נמצא" }, { status: 404 });
  }

  const profilePatch: { full_name?: string; phone?: string | null } = {};
  if (typeof body?.fullName === "string") {
    const nameResult = normalizeFullName(body.fullName);
    if (!nameResult.ok) {
      return NextResponse.json({ error: nameResult.error }, { status: 400 });
    }
    profilePatch.full_name = nameResult.name;
  }
  if (typeof body?.phone === "string") {
    const phoneResult = normalizePhone(body.phone);
    if (!phoneResult.ok) {
      return NextResponse.json({ error: phoneResult.error }, { status: 400 });
    }
    profilePatch.phone = phoneResult.phone || null;
  }

  if (Object.keys(profilePatch).length > 0) {
    const { error: profileError } = await admin
      .from("profiles")
      .update(profilePatch)
      .eq("id", userId);
    if (profileError) {
      return NextResponse.json({ error: "עדכון הפרטים נכשל" }, { status: 400 });
    }
  }

  const crmPatch: { kind?: string; note?: string; updated_at: string } = {
    updated_at: new Date().toISOString(),
  };
  if (typeof body?.kind === "string") {
    if (!isCrmKindOverride(body.kind)) {
      return NextResponse.json({ error: "סוג החשבון לא תקין" }, { status: 400 });
    }
    crmPatch.kind = body.kind;
  }
  if (typeof body?.note === "string") {
    crmPatch.note = normalizeCrmNote(body.note);
  }

  if (crmPatch.kind !== undefined || crmPatch.note !== undefined) {
    const { data: existing } = await admin
      .from("crm_contacts")
      .select("user_id, kind, note")
      .eq("user_id", userId)
      .maybeSingle();

    const { error: crmError } = existing
      ? await admin.from("crm_contacts").update(crmPatch).eq("user_id", userId)
      : await admin.from("crm_contacts").insert({
          user_id: userId,
          kind: crmPatch.kind ?? "auto",
          note: crmPatch.note ?? "",
          updated_at: crmPatch.updated_at,
        });
    if (crmError) {
      return NextResponse.json({ error: "עדכון כרטיס הקשר נכשל" }, { status: 400 });
    }
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("full_name, phone")
    .eq("id", userId)
    .maybeSingle();
  const { data: crm } = await admin
    .from("crm_contacts")
    .select("kind, note")
    .eq("user_id", userId)
    .maybeSingle();

  const email = authUser.user.email ?? "";
  return NextResponse.json({
    ok: true,
    user: {
      id: userId,
      email,
      full_name: profile?.full_name ?? "",
      phone: profile?.phone ?? "",
      crm_kind: resolveCrmKind(email, crm?.kind ?? "auto"),
      crm_kind_override: crm?.kind ?? "auto",
      crm_note: crm?.note ?? "",
    },
  });
}
