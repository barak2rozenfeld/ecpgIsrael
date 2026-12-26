import { getUser } from "@/lib/supabase/user";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { getPaddleInstance } from "@/lib/paddle-server";
import {
  pickAccessSubscription,
  subscriptionGrantsPaidAccess,
  type MirroredSubscription,
} from "@/lib/paddle-access";

export type AccountBilling = {
  email: string;
  customerId: string | null;
  subscription: MirroredSubscription | null;
  /** Every subscription that still gives access. Usually there is one. */
  activeSubscriptions: MirroredSubscription[];
  hasPaidAccess: boolean;
};

export async function getSignedInPaddleCustomerId() {
  const user = await getUser();
  if (!user?.email) return null;
  return resolveCustomerId(user.id, user.email);
}

async function resolveCustomerId(userId: string, email: string) {
  if (!isAdminConfigured()) return null;

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("paddle_customer_id")
    .eq("id", userId)
    .maybeSingle();

  if (profile?.paddle_customer_id) {
    return profile.paddle_customer_id as string;
  }

  const { data: customers } = await admin.rpc("customer_ids_for_email", {
    p_email: email.trim().toLowerCase(),
  });

  return (
    ((customers ?? []) as { customer_id: string }[])[0]?.customer_id ?? null
  );
}

export async function getAccountBilling(): Promise<AccountBilling | null> {
  const user = await getUser();
  if (!user?.email) return null;

  const customerId = await resolveCustomerId(user.id, user.email);
  if (!customerId || !isAdminConfigured()) {
    return {
      email: user.email,
      customerId,
      subscription: null,
      activeSubscriptions: [],
      hasPaidAccess: false,
    };
  }

  const admin = createAdminClient();
  const { data } = await admin
    .from("subscriptions")
    .select(
      "subscription_id, customer_id, status, price_id, product_id, scheduled_change_action, scheduled_change_at"
    )
    .eq("customer_id", customerId)
    .order("updated_at", { ascending: false });

  const subscriptions = (data ?? []) as MirroredSubscription[];
  const subscription = pickAccessSubscription(subscriptions);

  return {
    email: user.email,
    customerId,
    subscription,
    activeSubscriptions: subscriptions.filter((row) =>
      subscriptionGrantsPaidAccess(row)
    ),
    hasPaidAccess: subscriptionGrantsPaidAccess(subscription),
  };
}

/** Mint a portal URL for the signed-in user. Never accepts a client customer ID. */
export async function mintPortalUrlForSignedInUser() {
  const user = await getUser();
  if (!user?.email) {
    return { error: "unauthenticated" as const };
  }

  const customerId = await resolveCustomerId(user.id, user.email);
  if (!customerId) {
    return { error: "no_customer" as const };
  }

  const paddle = getPaddleInstance();
  const session = await paddle.customerPortalSessions.create(customerId, []);
  return { url: session.urls.general.overview };
}
