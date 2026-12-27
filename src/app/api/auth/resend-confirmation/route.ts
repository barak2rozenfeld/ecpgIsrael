import { NextResponse } from "next/server";
import { isEmailConfigured, sendSignupConfirmationEmail } from "@/lib/email";
import { normalizeEmail } from "@/lib/paid-access";
import { clientIp, withinRateLimit } from "@/lib/rate-limit";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/**
 * Resends the signup confirmation link through the site's own mail
 * provider. Uses `magiclink`, not `signup`, so it never touches (or needs)
 * the password the account was created with. The database still blocks
 * `generateLink` from creating a brand new account for an email that never
 * paid or was invited, so this cannot be used to skip that gate.
 */
const GENERIC_MESSAGE =
  "אם האימייל הזה ממתין לאישור, יישלח אליו מייל חדש עם קישור. יש לפתוח את הקישור באותו דפדפן שבו נרשמת.";

export async function POST(request: Request) {
  if (!isSupabaseConfigured || !isAdminConfigured() || !isEmailConfigured()) {
    return NextResponse.json(
      { ok: false, error: "השליחה עדיין לא הופעלה." },
      { status: 503 }
    );
  }

  const body = (await request.json().catch(() => null)) as { email?: string } | null;
  const email = normalizeEmail(body?.email ?? "");
  if (!email || !email.includes("@")) {
    return NextResponse.json({ ok: false, error: "נא למלא אימייל תקין" }, { status: 400 });
  }

  const allowed =
    (await withinRateLimit({
      scope: "resend-confirmation-ip",
      id: clientIp(request),
      windowSeconds: 3600,
      max: 20,
    })) &&
    (await withinRateLimit({
      scope: "resend-confirmation-email",
      id: email,
      windowSeconds: 3600,
      max: 5,
    }));
  if (!allowed) {
    return NextResponse.json(
      { ok: false, error: "היו יותר מדי ניסיונות. אפשר לנסות שוב בעוד שעה." },
      { status: 429 }
    );
  }

  const admin = createAdminClient();
  const origin = new URL(request.url).origin;

  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });

  // Every outcome below returns the same generic message, so a resend
  // attempt never reveals whether this email has an account at all.
  if (error || !data.user) {
    if (error && error.message !== "signup_not_allowed") {
      console.error("Resend confirmation generateLink failed:", error.message);
    }
    return NextResponse.json({ ok: true, message: GENERIC_MESSAGE });
  }

  // Already confirmed: nothing to resend. A magic link would still sign
  // them in, which is not what a "resend confirmation" click should do.
  if (data.user.email_confirmed_at) {
    return NextResponse.json({ ok: true, message: GENERIC_MESSAGE });
  }

  const confirmUrl = new URL("/auth/confirm", origin);
  confirmUrl.searchParams.set("token_hash", data.properties.hashed_token);
  confirmUrl.searchParams.set("type", "magiclink");
  confirmUrl.searchParams.set("next", "/home");

  const fullName =
    typeof data.user.user_metadata?.full_name === "string"
      ? data.user.user_metadata.full_name
      : "";

  try {
    await sendSignupConfirmationEmail({ to: email, fullName, confirmUrl: confirmUrl.toString() });
  } catch (sendError) {
    console.error("Resend confirmation email failed:", (sendError as Error).message);
  }

  return NextResponse.json({ ok: true, message: GENERIC_MESSAGE });
}
