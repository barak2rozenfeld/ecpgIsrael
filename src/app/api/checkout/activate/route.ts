import { NextResponse } from "next/server";
import { userPaidAccess } from "@/lib/paid-access";
import { getAccountBilling } from "@/lib/paddle-portal";
import { getPaddleInstance } from "@/lib/paddle-server";
import { syncBillingByEmail, syncSubscriptionFromPaddle } from "@/lib/paddle-sync";
import { withinRateLimit } from "@/lib/rate-limit";
import { getUser } from "@/lib/supabase/user";

const TRANSACTION_ID = /^txn_[a-z0-9]+$/i;
const DONE = new Set(["completed", "paid", "billed"]);

/**
 * Asked by the page after the checkout. Paddle is read directly, so access does
 * not wait for the webhook. Answers "active", "pending", or "other" when the
 * payment does not belong to this account.
 */
export async function POST(request: Request) {
  const user = await getUser();
  if (!user?.email) {
    return NextResponse.json({ ok: false, error: "יש להתחבר קודם" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { transactionId?: unknown } | null;
  const transactionId = typeof body?.transactionId === "string" ? body.transactionId : "";
  if (transactionId && !TRANSACTION_ID.test(transactionId)) {
    return NextResponse.json({ ok: false, error: "מזהה תשלום לא תקין" }, { status: 400 });
  }
  const allowed = await withinRateLimit({
    scope: "checkout-activate",
    id: user.id,
    windowSeconds: 600,
    max: 90,
  });
  if (!allowed) return NextResponse.json({ ok: true, state: "pending" });

  try {
    const email = user.email.trim().toLowerCase();
    let subscriptionId: string | null = null;
    // Without a transaction, only this account's own email is read from Paddle.
    if (transactionId) {
      const paddle = getPaddleInstance();
      const transaction = await paddle.transactions.get(transactionId);
      if (!DONE.has(transaction.status)) {
        return NextResponse.json({ ok: true, state: "pending" });
      }

      const customData = transaction.customData as { user_id?: unknown } | null;
      let mine = customData?.user_id === user.id;
      if (!mine && transaction.customerId) {
        const linked = (await getAccountBilling())?.customerIds ?? [];
        mine =
          linked.includes(transaction.customerId) ||
          (await paddle.customers.get(transaction.customerId)).email.trim().toLowerCase() === email;
      }
      if (!mine) return NextResponse.json({ ok: true, state: "other" });
      subscriptionId = transaction.subscriptionId;
    }

    await syncBillingByEmail(email);
    if (subscriptionId) {
      await syncSubscriptionFromPaddle(subscriptionId, new Date().toISOString());
    }
    const access = await userPaidAccess();
    return NextResponse.json({ ok: true, state: access === "paid" ? "active" : "pending" });
  } catch (error) {
    console.error("Activation check failed:", (error as Error).message);
    return NextResponse.json({ ok: true, state: "pending" });
  }
}
