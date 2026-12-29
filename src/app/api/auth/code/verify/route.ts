import { NextResponse } from "next/server";
import { findAccount, signInConfirmedAccount } from "@/lib/account-session";
import { isOwnJsonRequest } from "@/lib/own-request";
import { isAdminEmail, normalizeEmail } from "@/lib/paid-access";
import { clientIp, withinRateLimit } from "@/lib/rate-limit";
import {
  SIGNUP_CODE_PATTERN,
  checkSignupCode,
  codeProblem,
  deleteSignupCode,
  guessAllowed,
} from "@/lib/signup-code";
import { isSignupDemoEmail } from "@/lib/signup-demo";
import { isAdminConfigured } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isUnpaidRegistration } from "@/lib/unpaid-registration";
import { isValidEmail } from "@/lib/validate";

function fail(error: string, status: number) {
  return NextResponse.json({ ok: false, error }, { status });
}

/**
 * A correct code signs an existing account in. A new email, or an account that
 * was never paid for, continues to the account details. The demo address always continues to the details, so a
 * repeated check follows the same path as a new registration. Nothing about
 * the account is revealed before the code.
 */
export async function POST(request: Request) {
  if (!isSupabaseConfigured || !isAdminConfigured()) {
    return fail("ההרשמה עדיין לא הופעלה. נפתח אותה בקרוב.", 503);
  }

  if (!isOwnJsonRequest(request)) return fail("הבקשה לא התקבלה.", 403);

  const body = (await request.json().catch(() => null)) as {
    email?: unknown;
    code?: unknown;
    keep?: unknown;
  } | null;
  const email = normalizeEmail(typeof body?.email === "string" ? body.email : "");
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  if (!isValidEmail(email)) return fail("נא למלא אימייל תקין", 400);
  if (!SIGNUP_CODE_PATTERN.test(code)) return fail("יש להקליד את 6 הספרות מהמייל.", 400);

  const demo = isSignupDemoEmail(email);
  const allowed =
    (await withinRateLimit({
      scope: "signup-verify-ip",
      id: clientIp(request),
      windowSeconds: 3600,
      max: 60,
    })) &&
    (demo ||
      (await withinRateLimit({
        scope: "signup-verify-email",
        id: email,
        windowSeconds: 600,
        max: 10,
      }))) &&
    (await guessAllowed(email));
  if (!allowed) return fail("היו יותר מדי ניסיונות. אפשר לנסות שוב מאוחר יותר, או להיכנס עם סיסמה.", 429);

  try {
    const result = await checkSignupCode(email, code);
    if (result !== "ok") return fail(codeProblem(result), 400);

    const account = await findAccount(email);
    if (account?.email_confirmed_at && !demo) {
      // The site admin's account is not opened by an emailed code alone.
      if (isAdminEmail(email)) return fail("לחשבון הזה נכנסים עם סיסמה.", 403);
      // A registration that was never paid for can be filled in again, and the
      // new details replace the old ones. The owner of the inbox may also keep
      // the details and continue to payment.
      if (body?.keep !== true && (await isUnpaidRegistration(account.id, email))) {
        return NextResponse.json({ ok: true, status: "details", again: true });
      }
      await signInConfirmedAccount(email);
      await deleteSignupCode(email);
      return NextResponse.json({ ok: true, status: "signed-in" });
    }
  } catch (error) {
    console.error("Signup code check failed:", (error as Error).message);
    return fail("לא הצלחנו לבדוק את הקוד כרגע. אפשר לנסות שוב בעוד רגע.", 500);
  }

  return NextResponse.json({ ok: true, status: "details" });
}
