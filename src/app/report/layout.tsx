import { redirect } from "next/navigation";
import { userHasAppAccess } from "@/lib/paid-access";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getUser } from "@/lib/supabase/user";

export default async function ReportLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured) {
    return children;
  }

  const user = await getUser();
  if (!user) {
    redirect("/login?next=/report");
  }

  if (!(await userHasAppAccess())) {
    redirect("/account?need=plan");
  }

  return children;
}
