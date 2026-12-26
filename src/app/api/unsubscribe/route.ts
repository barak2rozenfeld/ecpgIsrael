import { NextResponse } from "next/server";
import { saveMarketingChoice } from "@/lib/legal-consent";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { isValidUnsubscribe } from "@/lib/unsubscribe";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    u?: unknown;
    t?: unknown;
  } | null;
  const userId = typeof body?.u === "string" ? body.u : "";
  const token = typeof body?.t === "string" ? body.t : "";
  if (!isAdminConfigured() || !isValidUnsubscribe(userId, token)) {
    return NextResponse.json({ ok: false, error: "קישור ההסרה אינו תקין" }, { status: 400 });
  }
  try {
    const { data, error } = await createAdminClient().auth.admin.getUserById(userId);
    // Saying "removed" after a failed lookup would be a lie.
    if (error && error.status !== 404) throw error;
    // A deleted account has no mailing anyway.
    if (data.user?.email) {
      await saveMarketingChoice({
        userId,
        email: data.user.email,
        marketingOptIn: false,
        source: "unsubscribe-link",
      });
    }
  } catch (error) {
    console.error("Unsubscribe failed", (error as Error).message);
    return NextResponse.json({ ok: false, error: "ההסרה נכשלה. אפשר לנסות שוב." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
