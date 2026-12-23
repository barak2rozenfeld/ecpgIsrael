import { NextResponse } from "next/server";
import { emailHasPaidAccess, normalizeEmail } from "@/lib/paid-access";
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

  if (password.length < 6) {
    return NextResponse.json(
      { ok: false, error: "הסיסמה חייבת להיות לפחות 6 תווים" },
      { status: 400 }
    );
  }

  const paid = await emailHasPaidAccess(email);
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
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 400 }
    );
  }

  return NextResponse.json({
    ok: true,
    message: "נשלח מייל אימות לכתובת האימייל. יש לאשר אותו כדי להשלים את ההרשמה.",
  });
}
