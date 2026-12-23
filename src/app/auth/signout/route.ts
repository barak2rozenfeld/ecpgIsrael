import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function POST(request: NextRequest) {
  const { origin, searchParams } = new URL(request.url);

  if (isSupabaseConfigured) {
    const { createClient } = await import("@/lib/supabase/server");
    const supabase = await createClient();
    await supabase.auth.signOut();
  }

  const login = new URL("/login", origin);
  if (searchParams.get("reason") === "idle") {
    login.searchParams.set("reason", "idle");
  }
  return NextResponse.redirect(login, { status: 303 });
}
