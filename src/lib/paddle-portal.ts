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
  /** Every Paddle customer that belongs to this account. */
  customerIds: string[];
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

type Billing = {
  customerId: string | null;
  customerIds: string[];
  subscriptions: MirroredSubscription[];
};

const NO_BILLING: Billing = { customerId: null, customerIds: [], subscriptions: [] };

const CUSTOMER_ID = /^ctm_[a-z\d]{26}$/;

/**
 * Every Paddle customer of this account, with their subscriptions. One email can
 * have more than one customer. The one whose subscription gives access is used,
 * and a pointer to a customer that Paddle does not know is ignored. A failed
 * read throws, so a subscriber is never shown as someone without a plan.
 */
async function readBilling(userId: string, email: string): Promise<Billing> {
  const admin = createAdminClient();
  const [{ data: profile, error: profileError }, { data: byEmail, error: emailError }] = await Promise.all([
    admin.from("profiles").select("paddle_customer_id").eq("id", userId).maybeSingle(),
    admin.rpc("customer_ids_for_email", { p_email: email.trim().toLowerCase() }),
  ]);
  if (profileError || emailError) throw new Error((profileError ?? emailError)?.message);
  const ids = ((byEmail ?? []) as { customer_id: string }[]).map((row) => row.customer_id);
  const linked = profile?.paddle_customer_id as string | null | undefined;
  if (linked && !ids.includes(linked)) {
    const { data: known, error } = await admin
      .from("customers")
      .select("customer_id")
      .eq("customer_id", linked)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (known) ids.unshift(linked);
  }
  if (!ids.length) return NO_BILLING;

  const { data, error } = await admin
    .from("subscriptions")
    .select(
      "subscription_id, customer_id, status, price_id, product_id, scheduled_change_action, scheduled_change_at"
    )
    .in("customer_id", ids)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  const subscriptions = (data ?? []) as MirroredSubscription[];
  return {
    customerIds: ids,
    customerId: pickAccessSubscription(subscriptions)?.customer_id ?? ids[0],
    subscriptions,
  };
}

async function resolveCustomerId(userId: string, email: string) {
  if (!isAdminConfigured()) return null;
  return (await readBilling(userId, email)).customerId;
}

export async function getAccountBilling(): Promise<AccountBilling | null> {
  const user = await getUser();
  if (!user?.email) return null;

  const { customerId, customerIds, subscriptions } = isAdminConfigured()
    ? await readBilling(user.id, user.email)
    : NO_BILLING;
  const subscription = pickAccessSubscription(subscriptions);

  return {
    email: user.email,
    customerId,
    customerIds,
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

  const billing = isAdminConfigured() ? await readBilling(user.id, user.email) : NO_BILLING;
  const candidates = [...new Set([billing.customerId, ...billing.customerIds])].filter(
    (id): id is string => Boolean(id && CUSTOMER_ID.test(id))
  );
  if (!candidates.length) {
    return { error: "no_customer" as const };
  }

  // The customer with the subscription is first. Another one is tried only if
  // Paddle refuses it.
  const paddle = getPaddleInstance();
  let failure: unknown;
  for (const customerId of candidates) {
    try {
      const session = await paddle.customerPortalSessions.create(customerId, []);
      return { url: session.urls.general.overview };
    } catch (error) {
      console.error("Portal refused customer", customerId, (error as Error).message);
      failure = error;
    }
  }
  throw failure;
}
