import { NextResponse } from "next/server";
import { legalApproval, saveLegalApproval } from "@/lib/legal-consent";
import { isAdminConfigured } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/user";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user?.email) {
    return NextResponse.json({ ok: false, error: "יש להתחבר קודם" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { approved?: unknown } | null;
  if (body?.approved !== true) {
    return NextResponse.json({ ok: false, error: "צריך לאשר את התנאים" }, { status: 400 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json({ ok: false, error: "השמירה עדיין לא הופעלה" }, { status: 503 });
  }
  try {
    // When the lookup fails the approval is stored again, and is not lost.
    if ((await legalApproval(user.id)) !== "yes") {
      await saveLegalApproval({ userId: user.id, email: user.email });
    }
  } catch (error) {
    console.error("Legal approval save failed", (error as Error).message);
    return NextResponse.json(
      { ok: false, error: "שמירת האישור נכשלה. אפשר לנסות שוב." },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}
