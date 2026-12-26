import { NextResponse } from "next/server";
import { getPlanFeatures } from "@/lib/plan-access";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/user";

export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "יש להתחבר" }, { status: 401 });

  const features = await getPlanFeatures();
  if (!features.canUseSavedKindergartens) {
    return NextResponse.json(
      {
        error:
          features.plan === "none"
            ? "כדי לשמור מעונות צריך מנוי פעיל."
            : "מעונות שמורים זמינים במסלול מקצועי ובמסלול ארגוני",
      },
      { status: 403 }
    );
  }

  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "השמירה עדיין לא הופעלה" }, { status: 500 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("saved_kindergartens")
    .select("id, name, kindergarten_symbol, authority, updated_at")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("kindergartens load failed", error.message);
    return NextResponse.json({ error: "טעינת המעונות נכשלה" }, { status: 400 });
  }
  return NextResponse.json({
    kindergartens: (data ?? []).map((row) => ({
      name: row.name as string,
      kindergartenSymbol: (row.kindergarten_symbol as string) ?? "",
      authority: (row.authority as string) ?? "",
    })),
  });
}
