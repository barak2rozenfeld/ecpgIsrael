import { NextResponse } from "next/server";
import { getAccountBilling } from "@/lib/paddle-portal";
import {
  catalogPriceIdForPlan,
  isBasicPriceId,
  isCatalogPriceId,
  isGuidePriceId,
} from "@/lib/paddle-access";
import { getPaddleInstance } from "@/lib/paddle-server";
import { syncSubscriptionFromPaddle } from "@/lib/paddle-sync";
import { getUser } from "@/lib/supabase/user";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "יש להתחבר קודם" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    plan?: "basic" | "guide";
    preview?: boolean;
  } | null;
  const plan = body?.plan;
  if (plan !== "basic" && plan !== "guide") {
    return NextResponse.json({ ok: false, error: "יש לבחור מסלול" }, { status: 400 });
  }

  const billing = await getAccountBilling();
  const subscription = billing?.subscription;
  if (!subscription || !billing?.hasPaidAccess) {
    return NextResponse.json(
      { ok: false, error: "לא נמצא מנוי פעיל לחשבון הזה" },
      { status: 404 }
    );
  }
  if (!isCatalogPriceId(subscription.price_id)) {
    return NextResponse.json(
      { ok: false, error: "אפשר לשנות רק מנוי מהמחירון הנוכחי" },
      { status: 400 }
    );
  }
  if (subscription.status === "past_due") {
    return NextResponse.json(
      { ok: false, error: "אי אפשר לשנות מסלול בזמן שהתשלום באיחור" },
      { status: 400 }
    );
  }
  if (subscription.scheduled_change_action === "cancel") {
    return NextResponse.json(
      { ok: false, error: "אי אפשר לשנות מסלול אחרי שנקבע ביטול" },
      { status: 400 }
    );
  }

  const alreadyOnPlan =
    (plan === "guide" && isGuidePriceId(subscription.price_id)) ||
    (plan === "basic" && isBasicPriceId(subscription.price_id));
  if (alreadyOnPlan) {
    return NextResponse.json({ ok: true, unchanged: true });
  }

  const previewOnly = Boolean(
    (body as { preview?: boolean } | null)?.preview
  );
  const paddle = getPaddleInstance();
  const updateBody = {
    items: [{ priceId: catalogPriceIdForPlan(plan), quantity: 1 }],
    prorationBillingMode:
      (subscription.status === "trialing"
        ? "do_not_bill"
        : "prorated_immediately") as "do_not_bill" | "prorated_immediately",
  };

  if (previewOnly) {
    try {
      const preview = await paddle.subscriptions.previewUpdate(
        subscription.subscription_id,
        updateBody
      );
      const result = preview.updateSummary?.result;
      return NextResponse.json({
        ok: true,
        preview: {
          action: result?.action ?? null,
          amount: result?.amount ?? "0",
          currencyCode: result?.currencyCode ?? "ILS",
        },
      });
    } catch (error) {
      console.error("Subscription plan preview failed:", error);
      return NextResponse.json(
        { ok: false, error: "לא הצלחנו לחשב את השינוי כרגע." },
        { status: 502 }
      );
    }
  }

  try {
    await paddle.subscriptions.update(subscription.subscription_id, {
      items: [{ priceId: catalogPriceIdForPlan(plan), quantity: 1 }],
      prorationBillingMode:
        subscription.status === "trialing" ? "do_not_bill" : "prorated_immediately",
    });
    await syncSubscriptionFromPaddle(
      subscription.subscription_id,
      new Date().toISOString()
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Subscription plan change failed:", error);
    return NextResponse.json(
      {
        ok: false,
        error: "לא הצלחנו לשנות את המסלול כרגע. אפשר לנסות שוב בעוד רגע.",
      },
      { status: 502 }
    );
  }
}
