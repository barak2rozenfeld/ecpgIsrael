import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/auth-js";
import { AFTER_LOGIN_PATH, safeNextPath } from "@/lib/after-login";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

/**
 * Email link that works in any browser, once the templates in Supabase use
 * {{ .TokenHash }}. The older links keep going through /auth/callback.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash") ?? "";
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNextPath(searchParams.get("next") ?? AFTER_LOGIN_PATH);

  if (tokenHash && type && TYPES.has(type) && isSupabaseConfigured) {
    const { createClient } = await import("@/lib/supabase/server");
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }

  const login = new URL("/login", origin);
  login.searchParams.set("error", "link");
  return NextResponse.redirect(login);
}
