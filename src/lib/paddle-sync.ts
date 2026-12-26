import type { Customer, Subscription } from "@paddle/paddle-node-sdk";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPaddleInstance } from "@/lib/paddle-server";

type SubscriptionLike = {
  id: string;
  status: string;
  customerId: string;
  scheduledChange: { action: string; effectiveAt: string } | null;
  items: Array<{
    price: { id: string; productId: string } | null;
    product?: { id: string } | null;
  }>;
};

type CustomerLike = {
  id: string;
  email: string;
};

function firstPrice(subscription: SubscriptionLike) {
  const item = subscription.items[0];
  const priceId = item?.price?.id ?? "";
  const productId = item?.price?.productId ?? item?.product?.id ?? "";
  if (!priceId || !productId) {
    throw new Error(`Subscription ${subscription.id} is missing a price or product`);
  }
  return { priceId, productId };
}

export async function saveCustomer(
  customer: CustomerLike | Customer,
  eventAt: string | null
) {
  const admin = createAdminClient();
  const { error } = await admin.rpc("upsert_paddle_customer", {
    p_customer_id: customer.id,
    p_email: customer.email,
    p_last_event_at: eventAt,
  });
  if (error) throw error;

  const { error: linkError } = await admin.rpc("link_paddle_customer", {
    p_email: customer.email,
    p_customer_id: customer.id,
    p_subscription_id: null,
  });
  if (linkError) throw linkError;
}

export async function saveSubscription(
  subscription: SubscriptionLike | Subscription,
  eventAt: string | null
) {
  await ensureCustomer(subscription.customerId, eventAt);

  const { priceId, productId } = firstPrice(subscription);
  const admin = createAdminClient();
  const { error } = await admin.rpc("upsert_paddle_subscription", {
    p_subscription_id: subscription.id,
    p_customer_id: subscription.customerId,
    p_status: subscription.status,
    p_price_id: priceId,
    p_product_id: productId,
    p_scheduled_change_action: subscription.scheduledChange?.action ?? null,
    p_scheduled_change_at: subscription.scheduledChange?.effectiveAt ?? null,
    p_last_event_at: eventAt,
  });
  if (error) throw error;

  const { data: customer } = await admin
    .from("customers")
    .select("email")
    .eq("customer_id", subscription.customerId)
    .maybeSingle();

  if (customer?.email) {
    const { error: linkError } = await admin.rpc("link_paddle_customer", {
      p_email: customer.email,
      p_customer_id: subscription.customerId,
      p_subscription_id: subscription.id,
    });
    if (linkError) throw linkError;
  }
}

export async function ensureCustomer(customerId: string, eventAt: string | null) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("customers")
    .select("customer_id, email")
    .eq("customer_id", customerId)
    .maybeSingle();

  if (data?.customer_id) return data;

  const paddle = getPaddleInstance();
  const customer = await paddle.customers.get(customerId);
  await saveCustomer(customer, eventAt);
  return { customer_id: customer.id, email: customer.email };
}

/**
 * Read every customer of an email, and all their subscriptions, from Paddle.
 * Returns the customer ids. Throws when Paddle does not answer, so a failed
 * lookup is never taken as "no subscription".
 */
export async function syncBillingByEmail(email: string) {
  const paddle = getPaddleInstance();
  const now = new Date().toISOString();
  const customerIds: string[] = [];
  for await (const customer of paddle.customers.list({
    email: [email],
    status: ["active", "archived"],
  })) {
    await saveCustomer(customer, now);
    customerIds.push(customer.id);
  }
  if (!customerIds.length) return customerIds;

  for await (const subscription of paddle.subscriptions.list({ customerId: customerIds })) {
    await saveSubscription(subscription, now);
  }
  return customerIds;
}

export async function syncSubscriptionFromPaddle(
  subscriptionId: string,
  eventAt: string | null
) {
  const paddle = getPaddleInstance();
  const subscription = await paddle.subscriptions.get(subscriptionId);
  await saveSubscription(subscription, eventAt);
}
