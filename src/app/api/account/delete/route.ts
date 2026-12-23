import { NextResponse } from "next/server";
import { prepareAccountDeletion } from "@/lib/account-delete";
import { isAdminEmail } from "@/lib/paid-access";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/supabase/user";

export async function POST() {
  const user = await getUser();
  if (!user?.email) {
    return NextResponse.json({ ok: false, error: "יש להתחבר קודם" }, { status: 401 });
  }
  if (isAdminEmail(user.email)) {
    return NextResponse.json(
      { ok: false, error: "אי אפשר למחוק מכאן חשבון ניהול" },
      { status: 400 }
    );
  }
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { ok: false, error: "מחיקת החשבון עדיין לא הופעלה" },
      { status: 500 }
    );
  }

  try {
    const prepared = await prepareAccountDeletion(user.id, user.email);

    const admin = createAdminClient();
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    if (prepared.customerId) {
      await admin
        .from("customers")
        .update({ email: `deleted+${prepared.customerId}@invalid.local` })
        .eq("customer_id", prepared.customerId);
    }

    const supabase = await createClient();
    await supabase.auth.signOut();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Account delete failed:", error);
    return NextResponse.json(
      { ok: false, error: "לא הצלחנו למחוק את החשבון כרגע. אפשר לנסות שוב בעוד רגע." },
      { status: 502 }
    );
  }
}
