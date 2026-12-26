import { adminEmails } from "@/lib/admin";
import { emailHasOrgAccess, emailHasPendingOrgInvite } from "@/lib/org";
import {
  pickAccessSubscription,
  subscriptionGrantsPaidAccess,
  type MirroredSubscription,
} from "@/lib/paddle-access";
import { getAccountBilling } from "@/lib/paddle-portal";
import { syncBillingByEmail } from "@/lib/paddle-sync";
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
  const { data, error } = await admin
    .from("subscriptions")
    .select(
      "subscription_id, customer_id, status, price_id, product_id, scheduled_change_action, scheduled_change_at"
    )
    .eq("customer_id", customerId)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);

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

/** "unknown" means that Paddle did not answer, and not that nothing was paid. */
export type PaidAccess = "paid" | "none" | "unknown";

async function syncPaidAccessFromPaddle(email: string): Promise<PaidAccess> {
  try {
    await syncBillingByEmail(email);
    return (await billingFromMirror(email)).hasPaidAccess ? "paid" : "none";
  } catch (error) {
    console.error("Paddle paid-access lookup failed:", error);
    return "unknown";
  }
}

export async function paidAccessForEmail(email: string): Promise<PaidAccess> {
  const normalized = normalizeEmail(email);
  if (!normalized) return "none";
  if (isAdminEmail(normalized)) return "paid";
  if (!isAdminConfigured()) return "none";
  if (await emailHasOrgAccess(normalized)) return "paid";

  const mirrored = await billingFromMirror(normalized);
  if (mirrored.hasPaidAccess) return "paid";

  return syncPaidAccessFromPaddle(normalized);
}

/** True when this email has a catalog subscription or accepted org membership. */
export async function emailHasPaidAccess(email: string) {
  return (await paidAccessForEmail(email)) === "paid";
}

/** Signup stays open for a pending org invite, before the invite is accepted. */
export async function emailCanSignUp(email: string) {
  if (await emailHasPaidAccess(email)) return true;
  return emailHasPendingOrgInvite(email);
}

export async function userPaidAccess(): Promise<PaidAccess> {
  const user = await getUser();
  if (!user?.email) return "none";
  // The linked customer counts also when its email was changed in Paddle.
  if ((await getAccountBilling())?.hasPaidAccess) return "paid";
  return paidAccessForEmail(user.email);
}
