import { redirect } from "next/navigation";
import { requireAppAccess } from "@/lib/require-app-access";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default async function HistoryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured) redirect("/report");
  await requireAppAccess("/history");
  return children;
}
