import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal";
import { createAdminClient } from "@/lib/supabase/admin";

export async function saveSignupConsent(options: {
  userId: string;
  email: string;
  marketingOptIn: boolean;
}) {
  const admin = createAdminClient();
  const { error } = await admin.from("legal_consents").insert({
    user_id: options.userId,
    email: options.email.trim().toLowerCase(),
    terms_accepted: true,
    privacy_accepted: true,
    marketing_opt_in: options.marketingOptIn,
    terms_version: TERMS_VERSION,
    privacy_version: PRIVACY_VERSION,
    source: "signup",
    accepted_at: new Date().toISOString(),
  });
  if (error) {
    throw new Error(error.message);
  }
}

export async function latestConsentsByUserIds(userIds: string[]) {
  if (userIds.length === 0) {
    return new Map<
      string,
      { terms_accepted: boolean; marketing_opt_in: boolean; accepted_at: string }
    >();
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("legal_consents")
    .select("user_id, terms_accepted, marketing_opt_in, accepted_at")
    .in("user_id", userIds)
    .order("accepted_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  const latest = new Map<
    string,
    { terms_accepted: boolean; marketing_opt_in: boolean; accepted_at: string }
  >();
  for (const row of data ?? []) {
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
