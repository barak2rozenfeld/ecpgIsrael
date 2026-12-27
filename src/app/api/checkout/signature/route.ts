import { NextResponse } from "next/server";
import { CHECKOUT_PRIVACY_VERSIONS, CHECKOUT_TERMS_VERSIONS } from "@/lib/legal";
import { saveLegalSignature } from "@/lib/legal-consent";
import { clientIp, withinRateLimit } from "@/lib/rate-limit";
import { isAdminConfigured } from "@/lib/supabase/admin";
import { extractSignaturePng } from "@/lib/validate";

const TRANSACTION_ID_PATTERN = /^[a-zA-Z0-9_]{3,64}$/;

/**
 * Saves the drawn signature from the pre-payment approval, before the Paddle
 * checkout opens. No account exists yet at this point, so the record is kept
 * by the transaction id, the same key `legal_consents` already uses to find
 * this approval once the webhook arrives.
 */
export async function POST(request: Request) {
  if (!isAdminConfigured()) {
    return NextResponse.json({ ok: false, error: "השמירה עדיין לא הופעלה" }, { status: 503 });
  }

  const allowed = await withinRateLimit({
    scope: "checkout-signature-ip",
    id: clientIp(request),
    windowSeconds: 3600,
    max: 30,
  });
  if (!allowed) {
    return NextResponse.json({ ok: false, error: "יותר מדי ניסיונות" }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as {
    transactionId?: string;
    signatureDataUrl?: string;
    termsVersion?: string;
    privacyVersion?: string;
  } | null;

  const transactionId = body?.transactionId?.trim() ?? "";
  if (!TRANSACTION_ID_PATTERN.test(transactionId)) {
    return NextResponse.json({ ok: false, error: "מזהה תשלום לא תקין" }, { status: 400 });
  }

  const signaturePng = extractSignaturePng(body?.signatureDataUrl);
  if (!signaturePng) {
    return NextResponse.json({ ok: false, error: "נא לחתום לפני המעבר לתשלום" }, { status: 400 });
  }

  const termsVersion =
    typeof body?.termsVersion === "string" && CHECKOUT_TERMS_VERSIONS.includes(body.termsVersion)
      ? body.termsVersion
      : CHECKOUT_TERMS_VERSIONS[CHECKOUT_TERMS_VERSIONS.length - 1];
  const privacyVersion =
    typeof body?.privacyVersion === "string" && CHECKOUT_PRIVACY_VERSIONS.includes(body.privacyVersion)
      ? body.privacyVersion
      : CHECKOUT_PRIVACY_VERSIONS[CHECKOUT_PRIVACY_VERSIONS.length - 1];

  try {
    await saveLegalSignature({
      source: "checkout",
      transactionId,
      termsVersion,
      privacyVersion,
      signaturePng,
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
  } catch (error) {
    console.error("Checkout signature save failed:", (error as Error).message);
    return NextResponse.json({ ok: false, error: "שמירת החתימה נכשלה" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
