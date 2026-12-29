import { after, NextResponse } from "next/server";
import { isEmailConfigured, sendPasswordResetEmail } from "@/lib/email";
import { isOwnJsonRequest } from "@/lib/own-request";
import { normalizeEmail } from "@/lib/paid-access";
import { clientIp, withinRateLimit } from "@/lib/rate-limit";
import { site } from "@/lib/site";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { isValidEmail } from "@/lib/validate";

function fail(error: string, status: number) {
  return NextResponse.json({ ok: false, error }, { status });
}

/**
 * Emails a password reset link that this site builds by itself, so it does not
 * depend on the address settings in Supabase, and it works on any device. The
 * answer is the same whether or not the account exists.
 */
export async function POST(request: Request) {
  if (!isAdminConfigured() || !isEmailConfigured()) {
    return fail("שחזור הסיסמה עדיין לא הופעל.", 503);
  }
  if (!isOwnJsonRequest(request)) return fail("הבקשה לא התקבלה.", 403);

  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = normalizeEmail(typeof body?.email === "string" ? body.email : "");
  if (!isValidEmail(email)) return fail("נא למלא אימייל תקין", 400);

  const allowed =
    (await withinRateLimit({
      scope: "password-reset-ip",
      id: clientIp(request),
      windowSeconds: 3600,
      max: 10,
    })) &&
    (await withinRateLimit({
      scope: "password-reset-email",
      id: email,
      windowSeconds: 3600,
      max: 4,
    })) &&
    (await withinRateLimit({
      scope: "password-reset-all",
      id: "all",
      windowSeconds: 3600,
      max: 100,
      failClosed: true,
    }));
  if (!allowed) return fail("נשלחו יותר מדי בקשות. אפשר לנסות שוב בעוד שעה.", 429);

  // A local server links back to itself. The live site always uses its own address.
  const origin =
    process.env.NODE_ENV === "production" ? site.url : new URL(request.url).origin;

  // Sent after the answer, so its timing does not reveal who is registered.
  after(async () => {
    const { data, error } = await createAdminClient().auth.admin.generateLink({
      type: "recovery",
      email,
    });
    if (error) {
      if (error.code !== "user_not_found") {
        console.error("Password reset link failed:", error.message);
      }
      return;
    }
    // The token is after the "#", which is never sent to a server or written to a log.
    await sendPasswordResetEmail({
      to: email,
      link: `${origin}/reset-password#token=${data.properties.hashed_token}`,
    });
  });

  return NextResponse.json({ ok: true });
}
