import { NextResponse } from "next/server";
import { hebrewError } from "@/lib/hebrew-error";
import {
  countOrgSeats,
  findUserIdByEmail,
  getOrgMembership,
} from "@/lib/org";
import { deliverOrgInvite, inviteMailto } from "@/lib/org-invite";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/user";

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "יש להתחבר" }, { status: 401 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "הזמנות עדיין לא הופעלו" }, { status: 500 });
  }

  const membership = await getOrgMembership();
  if (!membership || membership.role !== "admin") {
    return NextResponse.json({ error: "רק ניהול הארגון יכול להזמין צוות" }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as {
    email?: string;
    role?: "admin" | "guide";
  } | null;
  const email = normalizeEmail(body?.email ?? "");
  const role = body?.role === "admin" ? "admin" : "guide";
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "נא למלא אימייל תקין" }, { status: 400 });
  }

  const seats = await countOrgSeats(membership.orgId);
  if (seats >= membership.seatLimit) {
    return NextResponse.json(
      { error: "מספר המקומות בארגון מלא" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const existingUserId = await findUserIdByEmail(email);
  if (existingUserId) {
    const { data: profile } = await admin
      .from("profiles")
      .select("org_id")
      .eq("id", existingUserId)
      .maybeSingle();
    if (profile?.org_id && profile.org_id !== membership.orgId) {
      return NextResponse.json(
        { error: "החשבון הזה כבר משויך לארגון אחר" },
        { status: 400 }
      );
    }
    if (profile?.org_id === membership.orgId) {
      return NextResponse.json(
        { error: "החשבון הזה כבר בצוות הארגון" },
        { status: 400 }
      );
    }
  }

  const { error } = await admin.from("org_invites").insert({
    org_id: membership.orgId,
    email,
    role,
    invited_by: user.id,
  });
  if (error) {
    console.error("org invite failed", error.message);
    return NextResponse.json(
      {
        error:
          error.code === "23505"
            ? "האימייל הזה כבר הוזמן"
            : hebrewError(error, "שליחת ההזמנה נכשלה. אפשר לנסות שוב."),
      },
      { status: 400 }
    );
  }
  const origin = new URL(request.url).origin;
  const existingAccount = Boolean(existingUserId);
  const delivery = await deliverOrgInvite({
    email,
    origin,
    orgName: membership.orgName,
    existingAccount,
  });
  const actionUrl = existingAccount ? delivery.loginUrl : delivery.signupUrl;
  return NextResponse.json({
    ok: true,
    invited: true,
    emailed: delivery.emailed,
    actionUrl,
    mailto: inviteMailto(email, membership.orgName, actionUrl),
  });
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
  const body = (await request.json().catch(() => null)) as { id?: string } | null;
  if (!body?.id) {
    return NextResponse.json({ error: "חסרה הזמנה" }, { status: 400 });
  }
  const admin = createAdminClient();
  const { error } = await admin
    .from("org_invites")
    .delete()
    .eq("id", body.id)
    .eq("org_id", membership.orgId)
    .is("accepted_at", null);
  if (error) {
    console.error("org invite delete failed", error.message);
    return NextResponse.json({ error: "ביטול ההזמנה נכשל. אפשר לנסות שוב." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
