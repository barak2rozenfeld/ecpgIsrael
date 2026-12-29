import { isAdminEmail, paidAccessForEmail } from "@/lib/paid-access";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * An account that was opened and never paid for: no subscription now or before,
 * no organization, and no saved report. Registering again with the same email,
 * after the code, replaces its details.
 */
export async function isUnpaidRegistration(userId: string, email: string) {
  if (isAdminEmail(email)) return false;
  // "paid" also covers organizations, and "unknown" means Paddle did not answer.
  if ((await paidAccessForEmail(email)) !== "none") return false;

  const admin = createAdminClient();
  const [reports, profile, customers] = await Promise.all([
    admin.from("reports").select("id", { count: "exact", head: true }).eq("user_id", userId),
    admin.from("profiles").select("paddle_customer_id").eq("id", userId).maybeSingle(),
    admin.rpc("customer_ids_for_email", { p_email: email }),
  ]);
  const failure = reports.error ?? profile.error ?? customers.error;
  if (failure) throw new Error(failure.message);
  if (reports.count) return false;

  const ids = ((customers.data ?? []) as { customer_id: string }[]).map((row) => row.customer_id);
  if (profile.data?.paddle_customer_id) ids.push(profile.data.paddle_customer_id as string);
  if (!ids.length) return true;

  const { count, error } = await admin
    .from("subscriptions")
    .select("subscription_id", { count: "exact", head: true })
    .in("customer_id", ids);
  if (error) throw new Error(error.message);
  return !count;
}
