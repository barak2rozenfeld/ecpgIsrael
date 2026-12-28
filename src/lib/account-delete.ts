import { getAccountBilling } from "@/lib/paddle-portal";
import { getPaddleInstance } from "@/lib/paddle-server";
import {
  isCatalogPriceId,
  pickAccessSubscription,
  subscriptionGrantsPaidAccess,
  type MirroredSubscription,
} from "@/lib/paddle-access";
import { syncBillingByEmail, syncSubscriptionFromPaddle } from "@/lib/paddle-sync";
import { isSignupDemoEmail } from "@/lib/signup-demo";
import { createAdminClient } from "@/lib/supabase/admin";

async function subscriptionsForCustomer(customerId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("subscriptions")
    .select(
      "subscription_id, customer_id, status, price_id, product_id, scheduled_change_action, scheduled_change_at"
    )
    .eq("customer_id", customerId)
    .order("updated_at", { ascending: false });
  // An empty list would delete the account while the subscription still charges.
  if (error) throw new Error(error.message);
  return (data ?? []) as MirroredSubscription[];
}

async function cancelActiveSubscriptions(customerId: string) {
  const paddle = getPaddleInstance();
  const subscriptions = await subscriptionsForCustomer(customerId);
  // The Paddle account also sells another product, which is not touched here.
  const active = subscriptions.filter(
    (subscription) =>
      subscription.status !== "canceled" && isCatalogPriceId(subscription.price_id)
  );

  for (const subscription of active) {
    await paddle.subscriptions.cancel(subscription.subscription_id, {
      effectiveFrom: "immediately",
    });
    await syncSubscriptionFromPaddle(
      subscription.subscription_id,
      new Date().toISOString()
    );
  }

  return pickAccessSubscription(await subscriptionsForCustomer(customerId));
}

/**
 * Cancel everything that still bills this email. The list comes from Paddle and
 * not only from our copy. If Paddle does not answer this throws, and the
 * account is not deleted while a subscription may still be charging.
 */
export async function prepareAccountDeletion(userId: string, email: string) {
  const normalized = email.trim().toLowerCase();
  // Read before the sync, which can move the account to another customer. The
  // earlier customer may have a different email in Paddle by now.
  const linked = (await getAccountBilling())?.customerIds ?? [];
  const customerIds = new Set([...linked, ...(await syncBillingByEmail(normalized))]);

  let subscription: MirroredSubscription | null = null;
  for (const customerId of customerIds) {
    subscription = (await cancelActiveSubscriptions(customerId)) ?? subscription;
  }

  return {
    customerIds: [...customerIds],
    customerId: subscription?.customer_id ?? [...customerIds][0] ?? null,
    subscriptionId: subscription?.subscription_id ?? null,
    userId,
    email: normalized,
  };
}

export async function writeDeletedAccountHold(options: {
  email: string;
  customerId: string | null;
  subscriptionId: string | null;
}) {
  const admin = createAdminClient();
  await admin.from("deleted_account_holds").upsert({
    email: options.email.trim().toLowerCase(),
    customer_id: options.customerId,
    subscription_id: options.subscriptionId,
    deleted_at: new Date().toISOString(),
  });
}

export async function deletedAccountBlocksSignup(email: string) {
  const admin = createAdminClient();
  const normalized = email.trim().toLowerCase();
  if (isSignupDemoEmail(normalized)) {
    await admin.from("deleted_account_holds").delete().eq("email", normalized);
    return false;
  }
  const { data: hold } = await admin
    .from("deleted_account_holds")
    .select("email, customer_id, subscription_id")
    .eq("email", normalized)
    .maybeSingle();
  if (!hold) return false;

  if (hold.customer_id) {
    await syncBillingByEmail(normalized).catch(() => null);
  }

  if (!hold.subscription_id) {
    await admin.from("deleted_account_holds").delete().eq("email", normalized);
    return false;
  }

  const { data: subscription } = await admin
    .from("subscriptions")
    .select(
      "subscription_id, customer_id, status, price_id, product_id, scheduled_change_action, scheduled_change_at"
    )
    .eq("subscription_id", hold.subscription_id)
    .maybeSingle();

  if (subscriptionGrantsPaidAccess(subscription as MirroredSubscription | null)) {
    return true;
  }

  await admin.from("deleted_account_holds").delete().eq("email", normalized);
  return false;
}
