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
  if (
    logo &&
    (typeof logo !== "string" ||
      logo.length > 700_000 ||
      !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(logo))
  ) {
    return NextResponse.json({ error: "אפשר לשמור רק לוגו בקובץ PNG או JPEG, בגודל סביר." }, { status: 400 });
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
    console.error("brand logo save failed", error.message);
    return NextResponse.json({ error: "שמירת הלוגו נכשלה. אפשר לנסות שוב." }, { status: 400 });
  }
  return NextResponse.json({ ok: true, brandLogo: logo || null });
}
