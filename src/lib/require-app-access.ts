import { redirect } from "next/navigation";
import { hasLegalApproval } from "@/lib/legal-consent";
import { userPaidAccess } from "@/lib/paid-access";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getUser } from "@/lib/supabase/user";

/**
 * Sends unsigned users to login, unpaid users to the signed-in area, and
 * accounts that never approved the terms to the approval screen.
 */
export async function requireAppAccess(nextPath: string) {
  if (!isSupabaseConfigured) return;

  const user = await getUser();
  if (!user) {
    redirect(`/login?next=${nextPath}`);
  }

  const access = await userPaidAccess();
  if (access !== "paid") {
    redirect(access === "unknown" ? "/home?need=retry" : "/home?need=plan");
  }

  if (!(await hasLegalApproval(user.id))) {
    redirect(`/approve?next=${nextPath}`);
  }
}
