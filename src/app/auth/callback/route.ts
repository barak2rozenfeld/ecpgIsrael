import { NextResponse, type NextRequest } from "next/server";
import { AFTER_LOGIN_PATH, safeNextPath } from "@/lib/after-login";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? AFTER_LOGIN_PATH;

  if (code && isSupabaseConfigured) {
    const { createClient } = await import("@/lib/supabase/server");
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(safeNextPath(next), origin));
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}
