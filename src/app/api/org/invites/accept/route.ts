import { NextResponse } from "next/server";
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
    return NextResponse.json(
      { error: (error as Error).message || "אישור ההזמנה נכשל" },
      { status: 400 }
    );
  }
}
