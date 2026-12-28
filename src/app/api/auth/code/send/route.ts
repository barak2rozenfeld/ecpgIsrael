import { NextResponse } from "next/server";
import { isEmailConfigured, sendSignupCodeEmail } from "@/lib/email";
import { isOwnJsonRequest } from "@/lib/own-request";
import { normalizeEmail } from "@/lib/paid-access";
import { clientIp, withinRateLimit } from "@/lib/rate-limit";
import { createSignupCode } from "@/lib/signup-code";
import { isSignupDemoEmail } from "@/lib/signup-demo";
import { isAdminConfigured } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isValidEmail } from "@/lib/validate";

function fail(error: string, status: number) {
  return NextResponse.json({ ok: false, error }, { status });
}

/**
 * Sends a code to any well formed address, whether or not an account exists,
 * so the answer never reveals who is registered.
 */
export async function POST(request: Request) {
  if (!isSupabaseConfigured || !isAdminConfigured()) {
    return fail("ההרשמה עדיין לא הופעלה. נפתח אותה בקרוב.", 503);
  }

  if (!isOwnJsonRequest(request)) return fail("הבקשה לא התקבלה.", 403);

  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = normalizeEmail(typeof body?.email === "string" ? body.email : "");
  if (!isValidEmail(email)) return fail("נא למלא אימייל תקין", 400);

  const demo = isSignupDemoEmail(email);
  if (!demo && !isEmailConfigured()) {
    return fail("ההרשמה עדיין לא הופעלה. נפתח אותה בקרוב.", 503);
  }

  const allowed = demo
    ? (await withinRateLimit({
        scope: "signup-code-ip",
        id: clientIp(request),
        windowSeconds: 3600,
        max: 30,
      }))
    : (await withinRateLimit({
        scope: "signup-code-ip",
        id: clientIp(request),
        windowSeconds: 3600,
        max: 30,
      })) &&
      (await withinRateLimit({
        scope: "signup-code-email",
        id: email,
        windowSeconds: 3600,
        max: 6,
      })) &&
      // A cap for the whole site, so rotating addresses cannot empty the mail quota.
      (await withinRateLimit({
        scope: "signup-code-all",
        id: "all",
        windowSeconds: 3600,
        max: 200,
        failClosed: true,
      }));
  if (!allowed) return fail("נשלחו יותר מדי קודים. אפשר לנסות שוב בעוד שעה.", 429);

  try {
    const code = await createSignupCode(email);
    // The demo address has no inbox. The fixed code is already stored.
    if (!demo && !(await sendSignupCodeEmail({ to: email, code }))) {
      return fail("לא הצלחנו לשלוח את המייל כרגע. אפשר לנסות שוב בעוד רגע.", 502);
    }
  } catch (error) {
    console.error("Signup code failed:", (error as Error).message);
    return fail("לא הצלחנו לשלוח קוד כרגע. אפשר לנסות שוב בעוד רגע.", 500);
  }

  return NextResponse.json({ ok: true });
}
