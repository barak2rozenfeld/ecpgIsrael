import { createClient } from "@/lib/supabase/server";

export async function upsertSavedKindergarten(
  userId: string,
  data: Record<string, string>
) {
  const name = (data.kindergartenName ?? "").trim();
  if (!name) return;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("saved_kindergartens")
    .select("id")
    .eq("user_id", userId)
    .ilike("name", name)
    .maybeSingle();

  const payload = {
    user_id: userId,
    name,
    kindergarten_symbol: data.kindergartenSymbol ?? "",
    authority: data.authority ?? "",
    updated_at: new Date().toISOString(),
  };

  if (existing?.id) {
    await supabase.from("saved_kindergartens").update(payload).eq("id", existing.id);
    return;
  }

  await supabase.from("saved_kindergartens").insert(payload);
}
