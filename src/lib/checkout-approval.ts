import {
  CHECKOUT_PRIVACY_VERSIONS,
  CHECKOUT_TERMS_VERSIONS,
  PRIVACY_VERSION,
  TERMS_VERSION,
} from "@/lib/legal";

export type CheckoutApproval = {
  termsVersion: string;
  privacyVersion: string;
  acceptedAt: string;
};

/** Sent to Paddle with the payment, and comes back in the webhook. */
export function checkoutApprovalData() {
  return {
    terms_version: TERMS_VERSION,
    privacy_version: PRIVACY_VERSION,
    legal_accepted_at: new Date().toISOString(),
  };
}

/** The browser sends these values, so each one is checked before it is stored. */
export function readCheckoutApproval(data: unknown): CheckoutApproval | null {
  if (!data || typeof data !== "object") return null;
  const { terms_version, privacy_version, legal_accepted_at } = data as Record<string, unknown>;
  if (typeof terms_version !== "string" || !CHECKOUT_TERMS_VERSIONS.includes(terms_version)) return null;
  if (typeof privacy_version !== "string" || !CHECKOUT_PRIVACY_VERSIONS.includes(privacy_version)) return null;
  const time = typeof legal_accepted_at === "string" ? Date.parse(legal_accepted_at) : NaN;
  // A wrong clock on the device does not decide when the approval was given. A
  // date in the future would also hide a marketing choice that is made later.
  const age = Date.now() - time;
  const known = age >= 0 && age < 7 * 86_400_000;
  return {
    termsVersion: terms_version,
    privacyVersion: privacy_version,
    acceptedAt: new Date(known ? time : Date.now()).toISOString(),
  };
}
