import { NextResponse } from "next/server";
import { deletedAccountBlocksSignup } from "@/lib/account-delete";
import { saveSignupConsent } from "@/lib/legal-consent";
import { emailCanSignUp, normalizeEmail } from "@/lib/paid-access";
import { passwordIssue } from "@/lib/password";
import { normalizeFullName, normalizePhone } from "@/lib/phone";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!isSupabaseConfigured) {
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

  if (!isAdminConfigured()) {
    return NextResponse.json(
      { ok: false, error: "ההרשמה עדיין לא הופעלה. נפתח אותה בקרוב." },
      { status: 503 }
    );
  }

  const passwordError = passwordIssue(password);
  if (passwordError) {
    return NextResponse.json({ ok: false, error: passwordError }, { status: 400 });
  }

  if (isAdminConfigured() && (await deletedAccountBlocksSignup(email))) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "החשבון עם האימייל הזה נמחק, והמנוי הקודם עדיין פעיל. אפשר להירשם מחדש אחרי שהמנוי מסתיים, או אחרי תשלום חדש.",
      },
      { status: 403 }
    );
  }

  const paid = await emailCanSignUp(email);
  if (!paid) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "אפשר להירשם אחרי תשלום, עם אותו אימייל שבו שולם, או אחרי הזמנה לארגון. אפשר לבחור מסלול במחירון ואז לחזור להרשמה.",
      },
      { status: 403 }
    );
  }

  const origin = new URL(request.url).origin;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: {
        full_name: fullName,
        phone,
        accepted_legal: true,
        marketing_opt_in: marketingOptIn,
      },
    },
  });

  if (error) {
    const detail = error.message.toLowerCase();
    const blocked =
      detail.includes("signup_not_allowed") ||
      detail.includes("database error saving new user");
    return NextResponse.json(
      {
        ok: false,
        error: blocked
          ? "אפשר להירשם אחרי תשלום, עם אותו אימייל שבו שולם, או אחרי הזמנה לארגון. אפשר לבחור מסלול במחירון ואז לחזור להרשמה."
          : "ההרשמה לא הצליחה כרגע. אפשר לנסות שוב בעוד רגע.",
      },
      { status: blocked ? 403 : 400 }
    );
  }

  const userId = data.user?.id;
  const identities = data.user?.identities ?? [];
  // Supabase hides an existing account behind a user with no identities.
  if (userId && identities.length === 0) {
    return NextResponse.json({
      ok: true,
      message:
        "אם כתובת האימייל עוד לא רשומה, נשלח אליה מייל אימות. אם כבר יש חשבון עם האימייל הזה, אפשר להתחבר, או לבקש סיסמה חדשה דרך שכחתי סיסמה.",
    });
  }

  if (userId && identities.length > 0) {
    try {
      await saveSignupConsent({
        userId,
        email,
        marketingOptIn,
      });
    } catch (consentError) {
      console.error("Signup consent save failed:", consentError);
      try {
        await createAdminClient().auth.admin.deleteUser(userId);
      } catch (deleteError) {
        console.error("Signup rollback failed:", deleteError);
      }
      return NextResponse.json(
        {
          ok: false,
          error: "לא הצלחנו לשמור את אישור התקנון. אפשר לנסות להירשם שוב.",
        },
        { status: 500 }
      );
    }

    const { error: profileError } = await createAdminClient()
      .from("profiles")
      .update({ full_name: fullName, phone: phone || null })
      .eq("id", userId);
    if (profileError) {
      console.error("Signup profile save failed:", profileError);
    }
  }

  return NextResponse.json({
    ok: true,
    message: "נשלח מייל אימות לכתובת האימייל. יש לאשר את המייל כדי להשלים את ההרשמה.",
  });
}
