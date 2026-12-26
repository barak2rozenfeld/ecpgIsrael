import { NextResponse } from "next/server";
import { normalizeFullName, normalizePhone } from "@/lib/phone";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/user";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "יש להתחבר" }, { status: 401 });
  }
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "השמירה עדיין לא הופעלה" }, { status: 500 });
  }

  const body = (await request.json().catch(() => null)) as {
    fullName?: string;
    phone?: string;
  } | null;

  const nameResult = normalizeFullName(body?.fullName ?? "");
  if (!nameResult.ok) {
    return NextResponse.json({ error: nameResult.error }, { status: 400 });
  }
  const phoneResult = normalizePhone(body?.phone ?? "");
  if (!phoneResult.ok) {
    return NextResponse.json({ error: phoneResult.error }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  const patch = {
    full_name: nameResult.name,
    phone: phoneResult.phone || null,
  };

  const { error } = existing
    ? await admin.from("profiles").update(patch).eq("id", user.id)
    : await admin.from("profiles").insert({ id: user.id, ...patch });

  if (error) {
    return NextResponse.json({ error: "לא הצלחנו לשמור את הפרטים. אפשר לנסות שוב." }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    fullName: nameResult.name,
    phone: phoneResult.phone,
  });
}
