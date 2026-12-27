import { NextResponse } from "next/server";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal";
import { legalApproval, saveLegalApproval, saveLegalSignature } from "@/lib/legal-consent";
import { userPaidAccess, type PaidAccess } from "@/lib/paid-access";
import { buyablePlan } from "@/lib/plan-choice";
import { clientIp, withinRateLimit } from "@/lib/rate-limit";
import { isAdminConfigured } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/user";
import { extractSignaturePng } from "@/lib/validate";

function fail(error: string, status: number) {
  return NextResponse.json({ ok: false, error }, { status });
}

/**
 * Asked right before the checkout opens. The buyer is signed in, so the payment
 * carries the account email, and nobody with a subscription is charged twice.
 */
export async function POST(request: Request) {
  const user = await getUser();
  if (!user?.email) return fail("יש להתחבר קודם", 401);
  if (!isAdminConfigured()) return fail("הקופה עדיין לא הופעלה.", 503);

  const body = (await request.json().catch(() => null)) as {
    plan?: unknown;
    acceptedLegal?: unknown;
    signatureDataUrl?: unknown;
  } | null;
  const plan = buyablePlan(body?.plan);
  if (!plan) return fail("המסלול לא נמצא. אפשר לבחור מחדש במחירון.", 400);

  const allowed = await withinRateLimit({
    scope: "checkout-open",
    id: user.id,
    windowSeconds: 3600,
    max: 40,
  });
  if (!allowed) return fail("היו יותר מדי ניסיונות. אפשר לנסות שוב בעוד שעה.", 429);

  let access: PaidAccess;
  try {
    access = await userPaidAccess();
  } catch (error) {
    console.error("Checkout subscription check failed:", (error as Error).message);
    access = "unknown";
  }
  if (access === "paid") return NextResponse.json({ ok: true, alreadyPaid: true });
  if (access === "unknown") {
    return fail(
      "לא הצלחנו לבדוק כרגע אם כבר יש מנוי, ולכן הקופה לא נפתחה. אם כבר שולם, אין צורך לשלם שוב. אפשר לנסות בעוד כמה דקות.",
      503
    );
  }

  // Approved once, when the account was opened. Asked here only for an account
  // that has no approval on record.
  if ((await legalApproval(user.id)) !== "yes") {
    const signaturePng = extractSignaturePng(body?.signatureDataUrl);
    if (body?.acceptedLegal !== true || !signaturePng) {
      return fail("כדי להמשיך לתשלום צריך לאשר את התנאים ולחתום.", 400);
    }
    try {
      await saveLegalApproval({ userId: user.id, email: user.email });
    } catch (error) {
      console.error("Checkout approval save failed:", (error as Error).message);
      return fail("שמירת האישור נכשלה. אפשר לנסות שוב.", 500);
    }
    try {
      await saveLegalSignature({
        source: "signup",
        userId: user.id,
        email: user.email,
        termsVersion: TERMS_VERSION,
        privacyVersion: PRIVACY_VERSION,
        signaturePng,
        ip: clientIp(request),
        userAgent: request.headers.get("user-agent") ?? undefined,
      });
    } catch (error) {
      console.error("Checkout signature save failed:", (error as Error).message);
    }
  }

  return NextResponse.json({
    ok: true,
    priceId: plan.priceId,
    email: user.email,
    // Also tells the payment page that the terms were approved in the account.
    customData: { user_id: user.id },
  });
}
