import { NextResponse } from "next/server";
import {
  prepareAccountDeletion,
  writeDeletedAccountHold,
} from "@/lib/account-delete";
import { closeEmptyOrg, orgAccountDeleteState } from "@/lib/org";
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
    const orgState = await orgAccountDeleteState(user.id);
    if (orgState.kind === "blocked") {
      return NextResponse.json(
        {
          ok: false,
          error:
            "אי אפשר למחוק את החשבון כל עוד יש חברי צוות בארגון ואין מנהל נוסף. אפשר להעביר את ניהול הארגון לחשבון אחר, ואז למחוק.",
        },
        { status: 400 }
      );
    }

    const prepared = await prepareAccountDeletion(user.id, user.email);

    const admin = createAdminClient();
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      console.error("Account delete failed:", error.message);
      return NextResponse.json(
        { ok: false, error: "לא הצלחנו למחוק את החשבון כרגע. אפשר לנסות שוב בעוד רגע." },
        { status: 400 }
      );
    }

    await writeDeletedAccountHold({
      email: prepared.email,
      customerId: prepared.customerId,
      subscriptionId: prepared.subscriptionId,
    });

    for (const customerId of prepared.customerIds) {
      await admin
        .from("customers")
        .update({ email: `deleted+${customerId}@invalid.local` })
        .eq("customer_id", customerId);
    }

    if (orgState.kind === "last-member") {
      await closeEmptyOrg(orgState.orgId);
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
