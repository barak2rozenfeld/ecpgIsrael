import { isSupabaseConfigured } from "./config";

export type Tier = "free" | "guide" | "org";

export type Profile = {
  id: string;
  full_name: string | null;
  phone: string | null;
  tier: Tier;
  org_id: string | null;
  role: "admin" | "guide";
};

/** Current authenticated user (server-side), or null. */
export async function getUser() {
  if (!isSupabaseConfigured) return null;
  const { createClient } = await import("./server");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

/** Current user's profile (server-side), or null. */
export async function getProfile(): Promise<Profile | null> {
  if (!isSupabaseConfigured) return null;
  const { createClient } = await import("./server");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const withPhone = await supabase
    .from("profiles")
    .select("id, full_name, phone, tier, org_id, role")
    .eq("id", user.id)
    .single();

  if (!withPhone.error) {
    return (withPhone.data as Profile) ?? null;
  }

  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, tier, org_id, role")
    .eq("id", user.id)
    .single();

  if (!data) return null;
  return { ...(data as Omit<Profile, "phone">), phone: null };
}
