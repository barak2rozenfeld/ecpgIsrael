import { NextResponse } from "next/server";
import { hebrewError } from "@/lib/hebrew-error";
import { acceptPendingInvite } from "@/lib/org";
import { getUser } from "@/lib/supabase/user";

export async function POST() {
  const user = await getUser();
  if (!user?.email) {
    return NextResponse.json({ error: "יש להתחבר" }, { status: 401 });
  }

  try {
    const orgId = await acceptPendingInvite(user.id, user.email);
    if (!orgId) {
      return NextResponse.json(
        { error: "אין הזמנה פתוחה לחשבון הזה" },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true, orgId });
  } catch (error) {
    console.error("org invite accept failed", (error as Error).message);
    return NextResponse.json(
      { error: hebrewError(error, "אישור ההזמנה נכשל. אפשר לנסות שוב.") },
      { status: 400 }
    );
  }
}
