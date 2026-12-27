import type { CheckoutApproval } from "@/lib/checkout-approval";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";

/**
 * Record a marketing choice made after signup. Every change is a new row, so
 * the history shows when consent was given and when it was removed.
 */
export async function saveMarketingChoice(options: {
  userId: string;
  email: string;
  marketingOptIn: boolean;
  source: "account" | "unsubscribe-link";
}) {
  const admin = createAdminClient();
  const { data: previous } = await admin
    .from("legal_consents")
    .select("terms_accepted, privacy_accepted, terms_version, privacy_version")
    .eq("user_id", options.userId)
    .order("accepted_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await admin.from("legal_consents").insert({
    user_id: options.userId,
    email: options.email.trim().toLowerCase(),
    terms_accepted: Boolean(previous?.terms_accepted),
    privacy_accepted: Boolean(previous?.privacy_accepted),
    marketing_opt_in: options.marketingOptIn,
    terms_version: previous?.terms_version ?? TERMS_VERSION,
    privacy_version: previous?.privacy_version ?? PRIVACY_VERSION,
    source: options.source,
    accepted_at: new Date().toISOString(),
  });
  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Whether this account ever approved the terms and the privacy policy. An
 * account that was invited or opened before the approval was recorded has none.
 */
export async function legalApproval(userId: string): Promise<"yes" | "no" | "unknown"> {
  if (!isAdminConfigured()) return "unknown";
  const { count, error } = await createAdminClient()
    .from("legal_consents")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("terms_accepted", true)
    .eq("privacy_accepted", true);
  if (error) {
    console.error("Legal approval lookup failed", error.message);
    return "unknown";
  }
  return (count ?? 0) > 0 ? "yes" : "no";
}

/** A database failure does not lock people out of their reports. */
export async function hasLegalApproval(userId: string) {
  return (await legalApproval(userId)) !== "no";
}

/** Approval that was given inside the account. The marketing choice stays. */
export async function saveLegalApproval(options: {
  userId: string;
  email: string;
  /** Set when the form also asked about marketing. */
  marketingOptIn?: boolean;
}) {
  const { error } = await createAdminClient().from("legal_consents").insert({
    user_id: options.userId,
    email: options.email.trim().toLowerCase(),
    terms_accepted: true,
    privacy_accepted: true,
    marketing_opt_in: options.marketingOptIn ?? (await marketingChoice(options.userId)),
    terms_version: TERMS_VERSION,
    privacy_version: PRIVACY_VERSION,
    source: "account",
  });
  if (error) throw new Error(error.message);
}

/**
 * Approval that was given before the payment. It arrives with the transaction,
 * so it is stored once for each payment, also when Paddle repeats the event.
 */
export async function saveCheckoutApproval(options: {
  transactionId: string;
  email: string;
  approval: CheckoutApproval;
}) {
  const admin = createAdminClient();
  const email = options.email.trim().toLowerCase();
  const { data: userId, error: userError } = await admin.rpc("find_user_id_by_email", {
    p_email: email,
  });
  if (userError) throw new Error(userError.message);
  const { error } = await admin.from("legal_consents").insert({
    user_id: userId ?? null,
    email,
    terms_accepted: true,
    privacy_accepted: true,
    marketing_opt_in: userId ? await marketingChoice(userId as string) : false,
    terms_version: options.approval.termsVersion,
    privacy_version: options.approval.privacyVersion,
    source: "checkout",
    accepted_at: options.approval.acceptedAt,
    paddle_transaction_id: options.transactionId,
  });
  // 23505: this payment is already recorded.
  if (error && error.code !== "23505") throw new Error(error.message);
}

/**
 * The drawn signature from the signup form or the pre-payment approval, kept
 * as the internal proof of consent alongside the checkbox record above. It is
 * never shown back to anyone through the site; it only exists for records.
 */
export async function saveLegalSignature(options: {
  source: "signup" | "checkout";
  userId?: string;
  email?: string;
  fullName?: string;
  transactionId?: string;
  termsVersion: string;
  privacyVersion?: string;
  signaturePng: string;
  ip?: string;
  userAgent?: string;
}) {
  const { error } = await createAdminClient().from("legal_signatures").insert({
    source: options.source,
    user_id: options.userId ?? null,
    email: options.email ? options.email.trim().toLowerCase() : null,
    full_name: options.fullName ?? null,
    transaction_id: options.transactionId ?? null,
    terms_version: options.termsVersion,
    privacy_version: options.privacyVersion ?? null,
    signature_png: options.signaturePng,
    ip: options.ip ?? null,
    user_agent: options.userAgent ?? null,
  });
  if (error) throw new Error(error.message);
}

export async function marketingChoice(userId: string) {
  const latest = await latestConsentsByUserIds([userId]);
  return latest.get(userId)?.marketing_opt_in ?? false;
}

export async function latestConsentsByUserIds(userIds: string[]) {
  if (userIds.length === 0) {
    return new Map<
      string,
      { terms_accepted: boolean; marketing_opt_in: boolean; accepted_at: string }
    >();
  }

  const admin = createAdminClient();
  const data = [];
  // Ids are sent in groups so the request address stays short enough.
  for (let start = 0; start < userIds.length; start += 100) {
    const group = userIds.slice(start, start + 100);
    const page = await fetchAll((from, to) =>
      admin
        .from("legal_consents")
        .select("user_id, terms_accepted, marketing_opt_in, accepted_at")
        .in("user_id", group)
        .order("accepted_at", { ascending: false })
        .range(from, to)
    );
    if (page.error) {
      throw new Error(page.error.message);
    }
    data.push(...page.data);
  }

  const latest = new Map<
    string,
    { terms_accepted: boolean; marketing_opt_in: boolean; accepted_at: string }
  >();
  for (const row of data) {
    const userId = row.user_id as string | null;
    if (!userId || latest.has(userId)) continue;
    latest.set(userId, {
      terms_accepted: Boolean(row.terms_accepted),
      marketing_opt_in: Boolean(row.marketing_opt_in),
      accepted_at: String(row.accepted_at ?? ""),
    });
  }
  return latest;
}
