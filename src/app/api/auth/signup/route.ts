import { NextResponse } from "next/server";
import { deletedAccountBlocksSignup } from "@/lib/account-delete";
import { emailCanSignUp, normalizeEmail } from "@/lib/paid-access";
import { passwordIssue } from "@/lib/password";
import { isAdminConfigured } from "@/lib/supabase/admin";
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
  } | null;

  const email = normalizeEmail(body?.email ?? "");
  const password = body?.password ?? "";
  const fullName = (body?.fullName ?? "").trim();

  if (!email || !password) {
    return NextResponse.json(
      { ok: false, error: "נא למלא אימייל וסיסמה" },
      { status: 400 }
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
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: { full_name: fullName },
    },
  });

  if (error) {
    const blocked = error.message.toLowerCase().includes("signup_not_allowed");
    return NextResponse.json(
      {
        ok: false,
        error: blocked
          ? "אפשר להירשם אחרי תשלום, עם אותו אימייל שבו שולם, או אחרי הזמנה לארגון. אפשר לבחור מסלול במחירון ואז לחזור להרשמה."
          : error.message,
      },
      { status: blocked ? 403 : 400 }
    );
  }

  return NextResponse.json({
    ok: true,
    message: "נשלח מייל אימות לכתובת האימייל. יש לאשר את המייל כדי להשלים את ההרשמה.",
  });
}
