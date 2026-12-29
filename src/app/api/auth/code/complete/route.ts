import { NextResponse } from "next/server";
import { deletedAccountBlocksSignup } from "@/lib/account-delete";
import { findAccount, signInConfirmedAccount } from "@/lib/account-session";
import { sendSignupSuccessEmail } from "@/lib/email";
import { isSignupDemoEmail } from "@/lib/signup-demo";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal";
import { saveLegalApproval, saveLegalSignature } from "@/lib/legal-consent";
import { isOwnJsonRequest } from "@/lib/own-request";
import { isAdminEmail, normalizeEmail } from "@/lib/paid-access";
import { passwordIssue } from "@/lib/password";
import { normalizeFullName } from "@/lib/phone";
import { clientIp, withinRateLimit } from "@/lib/rate-limit";
import {
  SIGNUP_CODE_PATTERN,
  allowAccountCreation,
  checkSignupCode,
  codeProblem,
  deleteSignupCode,
  guessAllowed,
} from "@/lib/signup-code";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { isUnpaidRegistration } from "@/lib/unpaid-registration";
import { extractSignaturePng, isValidEmail } from "@/lib/validate";

function fail(error: string, status: number) {
  return NextResponse.json({ ok: false, error }, { status });
}

/**
 * Creates the account, already confirmed, after the inbox was proved by code,
 * and signs this browser in. The one approval of the terms is recorded here.
 * The demo address can finish this form again: the existing account is updated
 * with the details just entered, instead of signing in without them.
 */
export async function POST(request: Request) {
  if (!isSupabaseConfigured || !isAdminConfigured()) {
    return fail("ההרשמה עדיין לא הופעלה. נפתח אותה בקרוב.", 503);
  }

  if (!isOwnJsonRequest(request)) return fail("הבקשה לא התקבלה.", 403);

  const body = (await request.json().catch(() => null)) as {
    email?: unknown;
    code?: unknown;
    fullName?: unknown;
    password?: unknown;
    acceptedLegal?: unknown;
    marketingOptIn?: unknown;
    signatureDataUrl?: unknown;
  } | null;

  const email = normalizeEmail(typeof body?.email === "string" ? body.email : "");
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const nameResult = normalizeFullName(typeof body?.fullName === "string" ? body.fullName : "");
  const marketingOptIn = body?.marketingOptIn === true;
  const signaturePng = extractSignaturePng(body?.signatureDataUrl);

  if (!isValidEmail(email) || !SIGNUP_CODE_PATTERN.test(code)) {
    return fail("צריך לאמת את האימייל מחדש.", 400);
  }
  if (!nameResult.ok) return fail(nameResult.error, 400);
  const passwordError = passwordIssue(password);
  if (passwordError) return fail(passwordError, 400);
  if (body?.acceptedLegal !== true) return fail("כדי להמשיך צריך לאשר את התנאים.", 400);
  if (!signaturePng) return fail("נא לחתום לפני ההמשך.", 400);

  const allowed = await withinRateLimit({
    scope: "signup-complete-ip",
    id: clientIp(request),
    windowSeconds: 3600,
    max: 30,
  });
  if (!allowed || !(await guessAllowed(email))) {
    return fail("היו יותר מדי ניסיונות. אפשר לנסות שוב מאוחר יותר.", 429);
  }

  const fullName = nameResult.name;

  try {
    const result = await checkSignupCode(email, code);
    if (result !== "ok") return fail(codeProblem(result), 400);

    if (await deletedAccountBlocksSignup(email)) {
      return fail("אי אפשר להירשם כרגע עם האימייל הזה. אפשר לפנות אלינו דרך פרטי הקשר באתר.", 403);
    }

    const admin = createAdminClient();
    const existing = await findAccount(email);
    const demo = isSignupDemoEmail(email);
    if (
      existing?.email_confirmed_at &&
      !demo &&
      !(await isUnpaidRegistration(existing.id, email))
    ) {
      if (isAdminEmail(email)) return fail("לחשבון הזה נכנסים עם סיסמה.", 403);
      await signInConfirmedAccount(email);
      await deleteSignupCode(email);
      return NextResponse.json({ ok: true, status: "signed-in" });
    }

    const metadata = {
      full_name: fullName,
      accepted_legal: true,
      marketing_opt_in: marketingOptIn,
      terms_version: TERMS_VERSION,
      privacy_version: PRIVACY_VERSION,
    };

    let userId: string;
    if (existing) {
      // An unconfirmed or never paid account, or the demo account opened again.
      // The person who just proved the inbox decides the name and the password.
      const { error } = await admin.auth.admin.updateUserById(existing.id, {
        password,
        email_confirm: true,
        user_metadata: metadata,
      });
      if (error) throw new Error(error.message);
      userId = existing.id;
      await saveLegalApproval({ userId, email, marketingOptIn });
    } else {
      // The database records the approval from the metadata of a new account.
      await allowAccountCreation(email);
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: metadata,
      });
      if (error || !data.user) throw new Error(error?.message ?? "no user was created");
      userId = data.user.id;
    }

    const supabase = await createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) throw new Error(signInError.message);

    const { error: profileError } = await admin
      .from("profiles")
      .update({ full_name: fullName })
      .eq("id", userId);
    if (profileError) console.error("Signup profile save failed:", profileError.message);

    try {
      await saveLegalSignature({
        source: "signup",
        userId,
        email,
        fullName,
        termsVersion: TERMS_VERSION,
        privacyVersion: PRIVACY_VERSION,
        signaturePng,
        ip: clientIp(request),
        userAgent: request.headers.get("user-agent") ?? undefined,
      });
    } catch (signatureError) {
      // The account is open. A record that failed to save never undoes it.
      console.error("Signup signature save failed:", (signatureError as Error).message);
    }

    await deleteSignupCode(email);
    if (!demo) {
      await sendSignupSuccessEmail({ to: email, fullName });
    }
    return NextResponse.json({ ok: true, status: "created" });
  } catch (error) {
    console.error("Signup failed:", (error as Error).message);
    return fail("ההרשמה לא הצליחה כרגע. אפשר לנסות שוב בעוד רגע.", 500);
  }
}
