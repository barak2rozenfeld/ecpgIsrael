import { NextResponse } from "next/server";
import { deletedAccountBlocksSignup } from "@/lib/account-delete";
import { isEmailConfigured, sendSignupConfirmationEmail } from "@/lib/email";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal";
import { saveLegalSignature } from "@/lib/legal-consent";
import { emailCanSignUp, normalizeEmail } from "@/lib/paid-access";
import { passwordIssue } from "@/lib/password";
import { normalizeFullName, normalizePhone } from "@/lib/phone";
import { clientIp, withinRateLimit } from "@/lib/rate-limit";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { extractSignaturePng } from "@/lib/validate";

/**
 * Every branch here tells the truth: whether this email already paid (or was
 * invited), whether it already has an account, or whether the account was
 * just created. The signup form decides what to show from `code`.
 */
type SignupCode = "check-email" | "needs-payment" | "account-exists" | "blocked" | "error";

function respond(
  code: SignupCode,
  options: { ok: boolean; error?: string; redirect?: string; status?: number; email?: string }
) {
  return NextResponse.json(
    { ok: options.ok, code, error: options.error, redirect: options.redirect, email: options.email },
    { status: options.status ?? (options.ok ? 200 : 400) }
  );
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured || !isAdminConfigured()) {
    return respond("error", {
      ok: false,
      error: "ההרשמה עדיין לא הופעלה. נפתח אותה בקרוב.",
      status: 503,
    });
  }

  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
    fullName?: string;
    phone?: string;
    acceptedLegal?: boolean;
    marketingOptIn?: boolean;
    signatureDataUrl?: string;
  } | null;

  const email = normalizeEmail(body?.email ?? "");
  const password = body?.password ?? "";
  const nameResult = normalizeFullName(body?.fullName ?? "");
  const phoneResult = normalizePhone(body?.phone ?? "");
  const acceptedLegal = body?.acceptedLegal === true;
  const marketingOptIn = body?.marketingOptIn === true;
  const signaturePng = extractSignaturePng(body?.signatureDataUrl);

  if (!email || !password) {
    return respond("error", { ok: false, error: "נא למלא אימייל וסיסמה" });
  }

  if (!nameResult.ok) {
    return respond("error", { ok: false, error: nameResult.error });
  }

  if (!phoneResult.ok) {
    return respond("error", { ok: false, error: phoneResult.error });
  }

  const fullName = nameResult.name;
  const phone = phoneResult.phone;

  if (!acceptedLegal) {
    return respond("error", {
      ok: false,
      error: "כדי להירשם צריך לאשר את תנאי השימוש ואת מדיניות הפרטיות.",
    });
  }

  if (!signaturePng) {
    return respond("error", { ok: false, error: "נא לחתום לפני ההרשמה." });
  }

  const passwordError = passwordIssue(password);
  if (passwordError) {
    return respond("error", { ok: false, error: passwordError });
  }

  const allowed =
    (await withinRateLimit({
      scope: "signup-ip",
      id: clientIp(request),
      windowSeconds: 3600,
      max: 20,
    })) &&
    (await withinRateLimit({
      scope: "signup-email",
      id: email,
      windowSeconds: 3600,
      max: 5,
    }));
  if (!allowed) {
    return respond("error", {
      ok: false,
      error: "היו יותר מדי ניסיונות הרשמה. אפשר לנסות שוב בעוד שעה.",
      status: 429,
    });
  }

  if (await deletedAccountBlocksSignup(email)) {
    return respond("blocked", {
      ok: false,
      error:
        "אי אפשר להירשם כרגע עם האימייל הזה. אפשר לפנות אלינו דרך פרטי הקשר באתר.",
    });
  }

  // Signup stays gated on payment or a pending org invite. This is the only
  // check that decides whether an account gets created at all.
  if (!(await emailCanSignUp(email))) {
    return respond("needs-payment", {
      ok: false,
      redirect: "/prices",
      error:
        "לא נמצא תשלום או הזמנה לארגון עבור האימייל הזה. אפשר לבחור מסלול במחירון ולשלם, ואז לחזור ולהירשם עם אותו אימייל.",
    });
  }

  if (!isEmailConfigured()) {
    // Without a mail provider, no one could ever click the confirmation
    // link, so the account would be created but permanently unreachable.
    console.error("Signup blocked: RESEND_API_KEY or EMAIL_FROM is not set.");
    return respond("error", {
      ok: false,
      error: "ההרשמה עדיין לא הופעלה. נפתח אותה בקרוב.",
      status: 503,
    });
  }

  const admin = createAdminClient();
  const origin = new URL(request.url).origin;

  // generateLink creates the account (still unconfirmed) and returns a link
  // instead of sending one, so the confirmation email keeps the site's own
  // Hebrew wording and goes out through the site's own mail provider.
  const { data, error } = await admin.auth.admin.generateLink({
    type: "signup",
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        phone,
        accepted_legal: true,
        marketing_opt_in: marketingOptIn,
        terms_version: TERMS_VERSION,
        privacy_version: PRIVACY_VERSION,
      },
    },
  });

  if (error) {
    if (error.code === "email_exists" || error.message.toLowerCase().includes("already been registered")) {
      return respond("account-exists", {
        ok: false,
        error:
          "כבר יש חשבון עם האימייל הזה. אפשר להתחבר, או לבחור סיסמה חדשה דרך שכחתי סיסמה.",
      });
    }
    console.error("Signup failed:", error.message);
    return respond("error", {
      ok: false,
      error: "ההרשמה לא הצליחה כרגע. אפשר לנסות שוב בעוד רגע.",
    });
  }

  const userId = data.user?.id;
  if (userId) {
    const { error: profileError } = await admin
      .from("profiles")
      .update({ full_name: fullName, phone: phone || null })
      .eq("id", userId);
    if (profileError) {
      console.error("Signup profile save failed:", profileError);
    }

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
      // The signature is kept for records; a save failure here must never
      // undo an account that was already created and already paid for.
      console.error("Signup signature save failed:", (signatureError as Error).message);
    }
  }

  const confirmUrl = new URL("/auth/confirm", origin);
  confirmUrl.searchParams.set("token_hash", data.properties.hashed_token);
  confirmUrl.searchParams.set("type", "signup");
  confirmUrl.searchParams.set("next", "/home");

  try {
    await sendSignupConfirmationEmail({
      to: email,
      fullName,
      confirmUrl: confirmUrl.toString(),
    });
  } catch (sendError) {
    // The account exists but is unconfirmed and unreachable without this
    // mail, so a send failure must be reported, not swallowed like the old
    // best-effort welcome email was.
    console.error("Signup confirmation email failed:", (sendError as Error).message);
    return respond("error", {
      ok: false,
      error: "החשבון נפתח, אבל שליחת מייל האישור נכשלה כרגע. אפשר לנסות שוב בעוד רגע.",
    });
  }

  return respond("check-email", { ok: true, email });
}
