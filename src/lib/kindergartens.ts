import { createAdminClient } from "@/lib/supabase/admin";

export async function upsertSavedKindergarten(
  userId: string,
  data: Record<string, string>
) {
  const name = (data.kindergartenName ?? "").trim();
  if (!name) return;

  const admin = createAdminClient();
  const { data: rows } = await admin
    .from("saved_kindergartens")
    .select("id, name")
    .eq("user_id", userId);
  const existing = (rows ?? []).find(
    (row) => String(row.name ?? "").trim().toLowerCase() === name.toLowerCase()
  );

  const payload = {
    user_id: userId,
    name,
    kindergarten_symbol: data.kindergartenSymbol ?? "",
    authority: data.authority ?? "",
    updated_at: new Date().toISOString(),
  };

  if (existing?.id) {
    await admin.from("saved_kindergartens").update(payload).eq("id", existing.id);
    return;
  }

  await admin.from("saved_kindergartens").insert(payload);
}
