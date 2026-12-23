import { adminEmails } from "@/lib/admin";
import { emailHasOrgAccess, emailHasPendingOrgInvite } from "@/lib/org";
import {
  pickAccessSubscription,
  subscriptionGrantsPaidAccess,
  type MirroredSubscription,
} from "@/lib/paddle-access";
import { getPaddleInstance } from "@/lib/paddle-server";
import { saveCustomer, saveSubscription } from "@/lib/paddle-sync";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/user";

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function isAdminEmail(email: string | null | undefined) {
  if (!email) return false;
  return adminEmails().includes(normalizeEmail(email));
}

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

async function customerIdsForEmail(email: string) {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("customer_ids_for_email", {
    p_email: email,
  });
  if (error) throw error;
  return ((data ?? []) as { customer_id: string }[]).map((row) => row.customer_id);
}

async function billingFromMirror(email: string) {
  const customerIds = await customerIdsForEmail(email);
  for (const customerId of customerIds) {
    const subscriptions = await subscriptionsForCustomer(customerId);
    const subscription = pickAccessSubscription(subscriptions);
    if (subscriptionGrantsPaidAccess(subscription)) {
      return { customerId, subscription, hasPaidAccess: true };
    }
  }

  const customerId = customerIds[0] ?? null;
  if (!customerId) {
    return { customerId: null, subscription: null, hasPaidAccess: false };
  }

  const subscriptions = await subscriptionsForCustomer(customerId);
  const subscription = pickAccessSubscription(subscriptions);
  return {
    customerId,
    subscription,
    hasPaidAccess: subscriptionGrantsPaidAccess(subscription),
  };
}

async function syncPaidAccessFromPaddle(email: string) {
  try {
    const paddle = getPaddleInstance();
    const customers = await paddle.customers.list({ email: [email] }).next();
    const customer = customers[0];
    if (!customer) return false;

    await saveCustomer(customer, new Date().toISOString());
    const subscriptions = await paddle.subscriptions
      .list({ customerId: [customer.id] })
      .next();

    for (const subscription of subscriptions) {
      await saveSubscription(subscription, new Date().toISOString());
    }

    const mirrored = await billingFromMirror(email);
    return mirrored.hasPaidAccess;
  } catch (error) {
    console.error("Paddle paid-access lookup failed:", error);
    return false;
  }
}

/** True when this email has a catalog subscription or accepted org membership. */
export async function emailHasPaidAccess(email: string) {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  if (isAdminEmail(normalized)) return true;
  if (!isAdminConfigured()) return false;
  if (await emailHasOrgAccess(normalized)) return true;

  const mirrored = await billingFromMirror(normalized);
  if (mirrored.hasPaidAccess) return true;

  return syncPaidAccessFromPaddle(normalized);
}

/** Signup stays open for a pending org invite, before the invite is accepted. */
export async function emailCanSignUp(email: string) {
  if (await emailHasPaidAccess(email)) return true;
  return emailHasPendingOrgInvite(email);
}

export async function userHasAppAccess() {
  const user = await getUser();
  if (!user?.email) return false;
  return emailHasPaidAccess(user.email);
}
