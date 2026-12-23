import { getAccountBilling } from "@/lib/paddle-portal";
import { getPaddleInstance } from "@/lib/paddle-server";
import {
  pickAccessSubscription,
  subscriptionGrantsPaidAccess,
  type MirroredSubscription,
} from "@/lib/paddle-access";
import { saveCustomer, saveSubscription, syncSubscriptionFromPaddle } from "@/lib/paddle-sync";
import { createAdminClient } from "@/lib/supabase/admin";

async function subscriptionsForCustomer(customerId: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("subscriptions")
    .select(
      "subscription_id, customer_id, status, price_id, product_id, scheduled_change_action, scheduled_change_at"
    )
    .eq("customer_id", customerId)
    .order("updated_at", { ascending: false });
  return (data ?? []) as MirroredSubscription[];
}

async function syncBillingFromPaddle(email: string) {
  const paddle = getPaddleInstance();
  const customers = await paddle.customers.list({ email: [email] }).next();
  const customer = customers[0];
  if (!customer) return null;

  const now = new Date().toISOString();
  await saveCustomer(customer, now);
  const subscriptions = await paddle.subscriptions
    .list({ customerId: [customer.id] })
    .next();
  for (const subscription of subscriptions) {
    await saveSubscription(subscription, now);
  }
  return customer.id;
}

async function cancelActiveSubscriptions(customerId: string) {
  const paddle = getPaddleInstance();
  const subscriptions = await subscriptionsForCustomer(customerId);
  const active = subscriptions.filter(
    (subscription) =>
      subscription.status !== "canceled" &&
      subscription.scheduled_change_action !== "cancel"
  );

  for (const subscription of active) {
    await paddle.subscriptions.cancel(subscription.subscription_id, {
      effectiveFrom: "next_billing_period",
    });
    await syncSubscriptionFromPaddle(
      subscription.subscription_id,
      new Date().toISOString()
    );
  }

  return pickAccessSubscription(await subscriptionsForCustomer(customerId));
}

export async function prepareAccountDeletion(userId: string, email: string) {
  const billing = await getAccountBilling();
  let customerId = billing?.customerId ?? null;

  if (!customerId || !billing?.subscription) {
    customerId = (await syncBillingFromPaddle(email)) ?? customerId;
  } else if (
    billing.subscription.status !== "canceled" &&
    billing.subscription.scheduled_change_action !== "cancel"
  ) {
    await syncSubscriptionFromPaddle(
      billing.subscription.subscription_id,
      new Date().toISOString()
    );
  }

  const subscription = customerId
    ? await cancelActiveSubscriptions(customerId)
    : billing?.subscription ?? null;

  const admin = createAdminClient();
  await admin.from("deleted_account_holds").upsert({
    email: email.trim().toLowerCase(),
    customer_id: customerId,
    subscription_id: subscription?.subscription_id ?? null,
    deleted_at: new Date().toISOString(),
  });

  return { customerId, subscriptionId: subscription?.subscription_id ?? null, userId };
}

export async function deletedAccountBlocksSignup(email: string) {
  const admin = createAdminClient();
  const normalized = email.trim().toLowerCase();
  const { data: hold } = await admin
    .from("deleted_account_holds")
    .select("email, customer_id, subscription_id")
    .eq("email", normalized)
    .maybeSingle();
  if (!hold) return false;

  if (hold.customer_id) {
    await syncBillingFromPaddle(normalized).catch(() => null);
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
