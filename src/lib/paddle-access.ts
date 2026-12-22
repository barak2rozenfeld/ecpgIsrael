export type MirroredSubscription = {
  subscription_id: string;
  customer_id: string;
  status: string;
  price_id: string;
  product_id: string;
  scheduled_change_action: string | null;
  scheduled_change_at: string | null;
};

/**
 * Paid access follows subscription.status.
 * A scheduled cancel or pause does not revoke access while status is still
 * active, trialing, or past_due. Access ends when status is actually canceled
 * or paused.
 */
export function subscriptionGrantsPaidAccess(
  subscription: Pick<MirroredSubscription, "status"> | null | undefined
) {
  if (!subscription) return false;

  switch (subscription.status) {
    case "active":
    case "trialing":
    case "past_due":
      return true;
    case "paused":
    case "canceled":
    default:
      return false;
  }
}

export function pickAccessSubscription(
  subscriptions: MirroredSubscription[]
): MirroredSubscription | null {
  if (subscriptions.length === 0) return null;

  const granting = subscriptions.find((row) =>
    subscriptionGrantsPaidAccess(row)
  );
  return granting ?? subscriptions[0] ?? null;
}
