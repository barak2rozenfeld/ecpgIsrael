import { NextResponse } from "next/server";
import { getPlanFeatures } from "@/lib/plan-access";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/user";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "יש להתחבר" }, { status: 401 });
  }

  const features = await getPlanFeatures();
  if (!features.canBrandReport) {
    return NextResponse.json(
      {
        error:
          features.plan === "none"
            ? "כדי להוסיף מיתוג אישי צריך מנוי פעיל."
            : "מיתוג אישי זמין במסלול מקצועי ובמסלול ארגוני",
      },
      { status: 403 }
    );
  }
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "השמירה עדיין לא הופעלה" }, { status: 500 });
  }

  const body = (await request.json().catch(() => null)) as { logo?: string } | null;
  const logo = body?.logo ?? "";
  if (logo && (!logo.startsWith("data:image/") || logo.length > 700_000)) {
    return NextResponse.json({ error: "קובץ הלוגו גדול מדי או לא תקין" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  const { error } = existing
    ? await admin
        .from("profiles")
        .update({ brand_logo: logo || null })
        .eq("id", user.id)
    : await admin.from("profiles").insert({
        id: user.id,
        brand_logo: logo || null,
      });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true, brandLogo: logo || null });
}
