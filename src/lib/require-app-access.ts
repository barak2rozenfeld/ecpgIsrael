import { redirect } from "next/navigation";
import { userHasAppAccess } from "@/lib/paid-access";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getUser } from "@/lib/supabase/user";

/** Sends unsigned users to login, and unpaid users to the account page. */
export async function requireAppAccess(nextPath: string) {
  if (!isSupabaseConfigured) return;

  const user = await getUser();
  if (!user) {
    redirect(`/login?next=${nextPath}`);
  }

  if (!(await userHasAppAccess())) {
    redirect("/account?need=plan");
  }
}
