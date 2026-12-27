import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** The account of this email, if there is one. */
export async function findAccount(email: string) {
  const admin = createAdminClient();
  const { data: userId, error } = await admin.rpc("find_user_id_by_email", { p_email: email });
  if (error) throw new Error(error.message);
  if (!userId) return null;
  const { data, error: userError } = await admin.auth.admin.getUserById(userId as string);
  if (userError || !data.user) throw new Error(userError?.message ?? "account lookup failed");
  return data.user;
}

/**
 * Signs this browser in to a confirmed account whose inbox was just proved by
 * code. Call it only for a confirmed account: for an unconfirmed one Supabase
 * would erase the password.
 */
export async function signInConfirmedAccount(email: string) {
  const { data, error } = await createAdminClient().auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  if (error) throw new Error(error.message);
  const supabase = await createClient();
  const { error: verifyError } = await supabase.auth.verifyOtp({
    type: "magiclink",
    token_hash: data.properties.hashed_token,
  });
  if (verifyError) throw new Error(verifyError.message);
}
