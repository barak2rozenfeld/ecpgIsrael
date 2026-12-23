import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/user";

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ portal?: string; need?: string; cancel?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/login?next=/account");

  const params = await searchParams;
  const query = new URLSearchParams();
  if (params.portal) query.set("portal", params.portal);
  if (params.need) query.set("need", params.need);
  if (params.cancel) query.set("cancel", params.cancel);
  const suffix = query.toString();
  redirect(suffix ? `/home?${suffix}` : "/home");
}
