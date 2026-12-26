import { NextResponse } from "next/server";
import { hebrewError } from "@/lib/hebrew-error";
import { getAdminUser } from "@/lib/admin";
import { countOrgSeats, findUserIdByEmail } from "@/lib/org";
import { deliverOrgInvite, inviteMailto } from "@/lib/org-invite";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export async function GET() {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return NextResponse.json({ error: "אין הרשאה" }, { status: 403 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "חסר מפתח ניהול של Supabase" }, { status: 500 });
  }

  const admin = createAdminClient();
  const { data: orgs, error } = await admin
    .from("orgs")
    .select("id, name, contact_email, seat_limit, active, created_at")
    .order("created_at", { ascending: false });
  if (error) {
    console.error("org request failed", error.message);
    return NextResponse.json(
      { error: hebrewError(error, "הפעולה על הארגונים נכשלה. אפשר לנסות שוב.") },
      { status: 400 }
    );
  }

  const rows = [];
  for (const org of orgs ?? []) {
    const seats = await countOrgSeats(org.id as string);
    rows.push({
      id: org.id,
      name: org.name,
      contactEmail: org.contact_email,
      seatLimit: org.seat_limit,
      seatsUsed: seats,
      active: org.active !== false,
      createdAt: org.created_at,
    });
  }
  return NextResponse.json({ orgs: rows });
}

export async function POST(request: Request) {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return NextResponse.json({ error: "אין הרשאה" }, { status: 403 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "חסר מפתח ניהול של Supabase" }, { status: 500 });
  }

  const body = (await request.json().catch(() => null)) as {
    name?: string;
    adminEmail?: string;
    contactEmail?: string;
    seatLimit?: number;
  } | null;
  const name = (body?.name ?? "").trim();
  const adminEmail = normalizeEmail(body?.adminEmail ?? "");
  const contactEmail = normalizeEmail(body?.contactEmail ?? adminEmail);
  const seatLimit = Number(body?.seatLimit ?? 5);
  if (!name || !adminEmail.includes("@")) {
    return NextResponse.json(
      { error: "נא למלא שם ארגון ואימייל לניהול הארגון" },
      { status: 400 }
    );
  }
  if (!Number.isFinite(seatLimit) || seatLimit < 1) {
    return NextResponse.json({ error: "מספר המקומות חייב להיות לפחות 1" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: org, error } = await admin
    .from("orgs")
    .insert({
      name,
      contact_email: contactEmail || null,
      seat_limit: seatLimit,
      tier: "org",
    })
    .select("id")
    .single();
  if (error || !org) {
    console.error("org create failed", error?.message);
    return NextResponse.json({ error: hebrewError(error, "יצירת הארגון נכשלה") }, { status: 400 });
  }

  const existingUserId = await findUserIdByEmail(adminEmail);
  const origin = new URL(request.url).origin;
  if (existingUserId) {
    const { error: profileError } = await admin
      .from("profiles")
      .update({ org_id: org.id, role: "admin", tier: "org" })
      .eq("id", existingUserId);
    if (profileError) {
      console.error("org admin update failed", profileError.message);
      return NextResponse.json(
        { error: hebrewError(profileError, "הארגון נוצר, אבל שיוך החשבון לניהול נכשל") },
        { status: 400 }
      );
    }
  } else {
    const { error: inviteError } = await admin.from("org_invites").insert({
      org_id: org.id,
      email: adminEmail,
      role: "admin",
      invited_by: adminUser.id,
    });
    if (inviteError) {
      console.error("org admin invite failed", inviteError.message);
      return NextResponse.json(
        { error: hebrewError(inviteError, "הארגון נוצר, אבל שמירת ההזמנה לניהול נכשלה") },
        { status: 400 }
      );
    }
  }

  const delivery = await deliverOrgInvite({
    email: adminEmail,
    origin,
    orgName: name,
    existingAccount: Boolean(existingUserId),
  });

  return NextResponse.json({
    ok: true,
    id: org.id,
    emailed: delivery.emailed,
    actionUrl: existingUserId ? delivery.loginUrl : delivery.signupUrl,
    mailto: inviteMailto(
      adminEmail,
      name,
      existingUserId ? delivery.loginUrl : delivery.signupUrl
    ),
  });
}

export async function PATCH(request: Request) {
  const adminUser = await getAdminUser();
  if (!adminUser) {
    return NextResponse.json({ error: "אין הרשאה" }, { status: 403 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "חסר מפתח ניהול של Supabase" }, { status: 500 });
  }
  const body = (await request.json().catch(() => null)) as {
    id?: string;
    active?: boolean;
  } | null;
  if (!body?.id || typeof body.active !== "boolean") {
    return NextResponse.json({ error: "חסרים פרטי העדכון" }, { status: 400 });
  }
  const admin = createAdminClient();
  const { error } = await admin
    .from("orgs")
    .update({ active: body.active })
    .eq("id", body.id);
  if (error) {
    console.error("org request failed", error.message);
    return NextResponse.json(
      { error: hebrewError(error, "הפעולה על הארגונים נכשלה. אפשר לנסות שוב.") },
      { status: 400 }
    );
  }
  return NextResponse.json({ ok: true });
}
