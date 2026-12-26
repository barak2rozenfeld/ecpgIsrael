import { NextResponse } from "next/server";
import { saveMarketingChoice } from "@/lib/legal-consent";
import { isAdminConfigured } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/user";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user?.email) {
    return NextResponse.json({ ok: false, error: "יש להתחבר קודם" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { optIn?: unknown } | null;
  if (typeof body?.optIn !== "boolean") {
    return NextResponse.json({ ok: false, error: "בקשה לא תקינה" }, { status: 400 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json({ ok: false, error: "השמירה עדיין לא הופעלה" }, { status: 503 });
  }
  try {
    await saveMarketingChoice({
      userId: user.id,
      email: user.email,
      marketingOptIn: body.optIn,
      source: "account",
    });
  } catch (error) {
    console.error("Marketing choice save failed", (error as Error).message);
    return NextResponse.json({ ok: false, error: "השמירה נכשלה" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
