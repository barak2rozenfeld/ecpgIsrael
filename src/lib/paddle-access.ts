import { isSandbox } from "@/lib/paddle";

export type MirroredSubscription = {
  subscription_id: string;
  customer_id: string;
  status: string;
  price_id: string;
  product_id: string;
  scheduled_change_action: string | null;
  scheduled_change_at: string | null;
};

const LIVE_CATALOG_PRICE_IDS = new Set([
  "pri_01mafmrqrje4dhx9kxegaf3tg4",
  "pri_01mafmrr0qxc6rw4385rta9pac",
  "pri_01mammnyqrbh2j5mtv6vafzdev",
]);

const SANDBOX_CATALOG_PRICE_IDS = new Set([
  "pri_01maftwc86d5avy27xdtt8bptv",
  "pri_01maftwcr6dta4t4whsy6ajtr1",
  "pri_01mammp5gje3qytx87626mdhjj",
]);

const LIVE_GUIDE_PRICE_IDS = new Set([
  "pri_01mafmrr0qxc6rw4385rta9pac",
  "pri_01mammnyqrbh2j5mtv6vafzdev",
]);

const SANDBOX_GUIDE_PRICE_IDS = new Set([
  "pri_01maftwcr6dta4t4whsy6ajtr1",
  "pri_01mammp5gje3qytx87626mdhjj",
]);

export function catalogPriceIds() {
  return isSandbox ? SANDBOX_CATALOG_PRICE_IDS : LIVE_CATALOG_PRICE_IDS;
}

export function isCatalogPriceId(priceId: string | null | undefined) {
  if (!priceId) return false;
  return catalogPriceIds().has(priceId);
}

export function isGuidePriceId(priceId: string | null | undefined) {
  if (!priceId) return false;
  return isSandbox
    ? SANDBOX_GUIDE_PRICE_IDS.has(priceId)
    : LIVE_GUIDE_PRICE_IDS.has(priceId);
}

/** The first professional price, ₪39, which is not sold any more. */
export function isRetiredPriceId(priceId: string | null | undefined) {
  return (
    priceId ===
    (isSandbox ? "pri_01maftwcr6dta4t4whsy6ajtr1" : "pri_01mafmrr0qxc6rw4385rta9pac")
  );
}

export function isBasicPriceId(priceId: string | null | undefined) {
  if (!priceId) return false;
  return isSandbox
    ? priceId === "pri_01maftwc86d5avy27xdtt8bptv"
    : priceId === "pri_01mafmrqrje4dhx9kxegaf3tg4";
}

export function catalogPriceIdForPlan(plan: "basic" | "guide") {
  if (plan === "guide") {
    return isSandbox
      ? "pri_01mammp5gje3qytx87626mdhjj"
      : "pri_01mammnyqrbh2j5mtv6vafzdev";
  }
  return isSandbox
    ? "pri_01maftwc86d5avy27xdtt8bptv"
    : "pri_01mafmrqrje4dhx9kxegaf3tg4";
}

/**
 * Paid access follows subscription.status and the current catalog.
 * A scheduled cancel or pause does not revoke access while status is still
 * active, trialing, or past_due. Access ends when status is actually canceled
 * or paused. Prices outside the current catalog do not grant access.
 */
export function subscriptionGrantsPaidAccess(
  subscription:
    | Pick<MirroredSubscription, "status" | "price_id">
    | null
    | undefined
) {
  if (!subscription) return false;
  if (!isCatalogPriceId(subscription.price_id)) return false;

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

  // When an account somehow holds two subscriptions, the wider plan wins,
  // so paying for the professional plan is never hidden by the basic one.
  const granting = subscriptions.filter((row) =>
    subscriptionGrantsPaidAccess(row)
  );
  if (granting.length) {
    return (
      granting.find((row) => isGuidePriceId(row.price_id)) ?? granting[0]
    );
  }
  const catalog = subscriptions.find((row) => isCatalogPriceId(row.price_id));
  if (catalog) return catalog;
  return subscriptions[0] ?? null;
}
