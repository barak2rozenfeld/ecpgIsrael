import { NextResponse } from "next/server";
import { getAccountBilling } from "@/lib/paddle-portal";
import { getPaddleInstance } from "@/lib/paddle-server";
import { syncSubscriptionFromPaddle } from "@/lib/paddle-sync";
import { getUser } from "@/lib/supabase/user";

export async function POST() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "יש להתחבר קודם" }, { status: 401 });
  }

  const billing = await getAccountBilling();
  const subscription = billing?.subscription;
  if (!subscription) {
    return NextResponse.json(
      { ok: false, error: "לא נמצא מנוי לחשבון הזה" },
      { status: 404 }
    );
  }

  if (subscription.status === "canceled") {
    return NextResponse.json(
      { ok: false, error: "המנוי כבר בוטל" },
      { status: 400 }
    );
  }

  if (subscription.scheduled_change_action === "cancel") {
    return NextResponse.json({
      ok: true,
      alreadyScheduled: true,
    });
  }

  try {
    const paddle = getPaddleInstance();
    await paddle.subscriptions.cancel(subscription.subscription_id, {
      effectiveFrom: "next_billing_period",
    });
    await syncSubscriptionFromPaddle(
      subscription.subscription_id,
      new Date().toISOString()
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Subscription cancel failed:", error);
    return NextResponse.json(
      { ok: false, error: "לא הצלחנו לבטל את המנוי כרגע. אפשר לנסות שוב בעוד רגע." },
      { status: 502 }
    );
  }
}
