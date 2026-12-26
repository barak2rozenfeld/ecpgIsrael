import { NextResponse } from "next/server";
import { getAccountBilling } from "@/lib/paddle-portal";
import { getPaddleInstance } from "@/lib/paddle-server";
import { syncSubscriptionFromPaddle } from "@/lib/paddle-sync";
import { getUser } from "@/lib/supabase/user";

/** Undo a cancellation that was scheduled for the end of the paid period. */
export async function POST() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "יש להתחבר קודם" }, { status: 401 });
  }

  const billing = await getAccountBilling();
  const scheduled = (billing?.activeSubscriptions ?? []).filter(
    (row) => row.scheduled_change_action === "cancel"
  );
  if (!scheduled.length) {
    return NextResponse.json(
      { ok: false, error: "אין ביטול מתוזמן לחשבון הזה" },
      { status: 404 }
    );
  }

  try {
    const paddle = getPaddleInstance();
    // Only the widest plan is resumed, so a leftover second plan stays canceled.
    const target =
      scheduled.find((row) => row.subscription_id === billing?.subscription?.subscription_id) ??
      scheduled[0];
    await paddle.subscriptions.update(target.subscription_id, { scheduledChange: null });
    await syncSubscriptionFromPaddle(target.subscription_id, new Date().toISOString());
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Subscription resume failed:", error);
    return NextResponse.json(
      { ok: false, error: "לא הצלחנו לבטל את הביטול כרגע. אפשר לנסות שוב בעוד רגע." },
      { status: 502 }
    );
  }
}
