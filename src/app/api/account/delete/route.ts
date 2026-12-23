import { NextResponse } from "next/server";
import { isAdminEmail } from "@/lib/paid-access";
import { getAccountBilling } from "@/lib/paddle-portal";
import { getPaddleInstance } from "@/lib/paddle-server";
import { syncSubscriptionFromPaddle } from "@/lib/paddle-sync";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/user";

export async function POST() {
  const user = await getUser();
  if (!user?.email) {
    return NextResponse.json({ ok: false, error: "יש להתחבר קודם" }, { status: 401 });
  }
  if (isAdminEmail(user.email)) {
    return NextResponse.json(
      { ok: false, error: "אי אפשר למחוק מכאן חשבון ניהול" },
      { status: 400 }
    );
  }
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { ok: false, error: "מחיקת החשבון עדיין לא הופעלה" },
      { status: 500 }
    );
  }

  try {
    const billing = await getAccountBilling();
    const subscription = billing?.subscription;
    if (
      subscription &&
      subscription.status !== "canceled" &&
      subscription.scheduled_change_action !== "cancel"
    ) {
      const paddle = getPaddleInstance();
      await paddle.subscriptions.cancel(subscription.subscription_id, {
        effectiveFrom: "next_billing_period",
      });
      await syncSubscriptionFromPaddle(
        subscription.subscription_id,
        new Date().toISOString()
      );
    }

    const admin = createAdminClient();
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Account delete failed:", error);
    return NextResponse.json(
      { ok: false, error: "לא הצלחנו למחוק את החשבון כרגע. אפשר לנסות שוב בעוד רגע." },
      { status: 502 }
    );
  }
}
