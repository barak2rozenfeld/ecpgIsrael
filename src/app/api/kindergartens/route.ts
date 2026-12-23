import { NextResponse } from "next/server";
import { getPlanFeatures } from "@/lib/plan-access";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/supabase/user";

export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "יש להתחבר" }, { status: 401 });

  const features = await getPlanFeatures();
  if (!features.canUseSavedKindergartens) {
    return NextResponse.json(
      { error: "מעונות שמורים זמינים במסלול מקצועי" },
      { status: 403 }
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("saved_kindergartens")
    .select("id, name, kindergarten_symbol, authority, updated_at")
    .order("updated_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({
    kindergartens: (data ?? []).map((row) => ({
      name: row.name as string,
      kindergartenSymbol: (row.kindergarten_symbol as string) ?? "",
      authority: (row.authority as string) ?? "",
    })),
  });
}
