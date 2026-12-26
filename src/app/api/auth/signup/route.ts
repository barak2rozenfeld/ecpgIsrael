import { NextResponse } from "next/server";
import { deletedAccountBlocksSignup } from "@/lib/account-delete";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal";
import { emailCanSignUp, normalizeEmail } from "@/lib/paid-access";
import { passwordIssue } from "@/lib/password";
import { normalizeFullName, normalizePhone } from "@/lib/phone";
import { clientIp, withinRateLimit } from "@/lib/rate-limit";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/**
 * The same answer for every address, so the form never tells whether an email
 * paid, was invited, or already has an account.
 */
const SIGNUP_ANSWER =
  "אם יש תשלום או הזמנה לכתובת הזו, ואין עדיין חשבון, נשלח אליה מייל אימות. מי ששילמו עכשיו יכולים לחכות כמה דקות ולנסות שוב עם אותו אימייל. מי שכבר יש להם חשבון יכולים להתחבר, או לבחור סיסמה חדשה דרך שכחתי סיסמה.";

function answer() {
  return NextResponse.json({ ok: true, message: SIGNUP_ANSWER });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured || !isAdminConfigured()) {
    return NextResponse.json(
      { ok: false, error: "ההרשמה עדיין לא הופעלה. נפתח אותה בקרוב." },
      { status: 503 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
    fullName?: string;
    phone?: string;
    acceptedLegal?: boolean;
    marketingOptIn?: boolean;
  } | null;

  const email = normalizeEmail(body?.email ?? "");
  const password = body?.password ?? "";
  const nameResult = normalizeFullName(body?.fullName ?? "");
  const phoneResult = normalizePhone(body?.phone ?? "");
  const acceptedLegal = body?.acceptedLegal === true;
  const marketingOptIn = body?.marketingOptIn === true;

  if (!email || !password) {
    return NextResponse.json(
      { ok: false, error: "נא למלא אימייל וסיסמה" },
      { status: 400 }
    );
  }

  if (!nameResult.ok) {
    return NextResponse.json({ ok: false, error: nameResult.error }, { status: 400 });
  }

  if (!phoneResult.ok) {
    return NextResponse.json({ ok: false, error: phoneResult.error }, { status: 400 });
  }

  const fullName = nameResult.name;
  const phone = phoneResult.phone;

  if (!acceptedLegal) {
    return NextResponse.json(
      {
        ok: false,
        error: "כדי להירשם צריך לאשר את תנאי השימוש ואת מדיניות הפרטיות.",
      },
      { status: 400 }
    );
  }

  const passwordError = passwordIssue(password);
  if (passwordError) {
    return NextResponse.json({ ok: false, error: passwordError }, { status: 400 });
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
    return NextResponse.json(
      { ok: false, error: "היו יותר מדי ניסיונות הרשמה. אפשר לנסות שוב בעוד שעה." },
      { status: 429 }
    );
  }

  if ((await deletedAccountBlocksSignup(email)) || !(await emailCanSignUp(email))) {
    return answer();
  }

  const origin = new URL(request.url).origin;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      // The database records the approval from these fields, together with the account.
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
    const detail = error.message.toLowerCase();
    if (
      detail.includes("signup_not_allowed") ||
      detail.includes("database error saving new user")
    ) {
      return answer();
    }
    return NextResponse.json(
      { ok: false, error: "ההרשמה לא הצליחה כרגע. אפשר לנסות שוב בעוד רגע." },
      { status: 400 }
    );
  }

  // Supabase hides an existing account behind a user with no identities.
  const userId = data.user?.id;
  if (userId && (data.user?.identities ?? []).length > 0) {
    const { error: profileError } = await createAdminClient()
      .from("profiles")
      .update({ full_name: fullName, phone: phone || null })
      .eq("id", userId);
    if (profileError) {
      console.error("Signup profile save failed:", profileError);
    }
  }

  return answer();
}
