import type { CrmKind } from "@/lib/crm-labels";
import {
  isGuidePriceId,
  pickAccessSubscription,
  subscriptionGrantsPaidAccess,
  type MirroredSubscription,
} from "@/lib/paddle-access";

/**
 * "none" registered and never paid. "ended" had a subscription that gives no access now.
 * "demo" has access from a row that was added by hand for testing, and nothing is charged.
 */
export type BillingState = "paid" | "demo" | "org" | "none" | "ended" | "admin";

/** Paddle IDs start with "sub_", so a "demo_" row was never charged. */
export function isDemoSubscription(subscription: Pick<MirroredSubscription, "subscription_id">) {
  return subscription.subscription_id.startsWith("demo_");
}

export type AccountBillingSummary = {
  billing: BillingState;
  paid_plan: "basic" | "guide" | null;
  past_due: boolean;
  cancel_scheduled: boolean;
};

/**
 * The same rule that opens the report: every Paddle customer of the account is
 * checked, and a subscription that gives access wins over a newer canceled one.
 */
export function summarizeAccountBilling({
  isAdmin,
  inActiveOrg,
  subscriptions,
}: {
  isAdmin: boolean;
  inActiveOrg: boolean;
  subscriptions: MirroredSubscription[];
}): AccountBillingSummary {
  const none = { paid_plan: null, past_due: false, cancel_scheduled: false };
  if (isAdmin) return { billing: "admin", ...none };

  // A real subscription wins over a demo one, so a real payment is never hidden.
  const charged = pickAccessSubscription(subscriptions.filter((row) => !isDemoSubscription(row)));
  const subscription =
    charged && subscriptionGrantsPaidAccess(charged) ? charged : pickAccessSubscription(subscriptions);
  if (subscription && subscriptionGrantsPaidAccess(subscription)) {
    return {
      billing: isDemoSubscription(subscription) ? "demo" : "paid",
      paid_plan: isGuidePriceId(subscription.price_id) ? "guide" : "basic",
      past_due: subscription.status === "past_due",
      cancel_scheduled: subscription.scheduled_change_action === "cancel",
    };
  }
  if (inActiveOrg) return { billing: "org", ...none };
  return { billing: subscription ? "ended" : "none", ...none };
}

/** Totals count real users only, so test, internal and admin accounts do not inflate them. */
export function billingTotals(users: (AccountBillingSummary & { crm_kind: CrmKind })[]) {
  const real = users.filter((user) => user.crm_kind === "real");
  const paid = real.filter((user) => user.billing === "paid");
  return {
    realUsers: real.length,
    paidSubscribers: paid.length,
    paidProfessional: paid.filter((user) => user.paid_plan === "guide").length,
    paidBasic: paid.filter((user) => user.paid_plan === "basic").length,
    orgUsers: real.filter((user) => user.billing === "org").length,
    unpaidUsers: real.filter((user) => user.billing === "none").length,
    endedUsers: real.filter((user) => user.billing === "ended").length,
    pastDue: paid.filter((user) => user.past_due).length,
    cancelScheduled: paid.filter((user) => user.cancel_scheduled).length,
  };
}
