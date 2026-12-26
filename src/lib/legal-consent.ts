import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal";
import { createAdminClient } from "@/lib/supabase/admin";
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
