"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import LegalCheckbox from "@/components/LegalCheckbox";
import { checkoutApprovalData } from "@/lib/checkout-approval";
import { isPaddleConfigured, isSandbox } from "@/lib/paddle";
import { loadPaddle } from "@/lib/paddle-browser";
import { bindCheckoutEscape, checkoutLocale } from "@/lib/paddle-checkout";

const CHECKOUT_FAILED =
  "לא ניתן לפתוח את הקופה כרגע. אפשר לרענן את העמוד, או לבדוק שחוסם פרסומות לא חוסם את Paddle.";

/** The page that payment links from Paddle open. */
export default function PayCheckout({
  paddleCustomerId,
  askApproval,
}: {
  paddleCustomerId?: string;
  /** False when the terms were already approved for this payment. */
  askApproval: boolean;
}) {
  // Kept from the first render, because the address changes while Paddle loads.
  const fromAddress = useSearchParams().get("_ptxn");
  const [transactionId] = useState(fromAddress);
  const [approved, setApproved] = useState(false);
  const [approvalError, setApprovalError] = useState("");
  const [signature, setSignature] = useState<string | null>(null);
  const [signatureError, setSignatureError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const canPay = isPaddleConfigured && Boolean(transactionId);

  async function openCheckout() {
    if (!transactionId) return;
    setError("");
    if (askApproval && !approved) {
      setApprovalError("כדי להמשיך לתשלום צריך לאשר את התנאים.");
      document.getElementById("pay-legal")?.focus();
      return;
    }
    if (askApproval && !signature) {
      setSignatureError("נא לחתום לפני המעבר לתשלום.");
      document.getElementById("pay-legal-signature")?.focus();
      return;
    }
    setBusy(true);
    try {
      const approvalData = askApproval ? checkoutApprovalData() : null;
      if (approvalData) {
        const signatureSaved = await fetch("/api/checkout/signature", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transactionId,
            signatureDataUrl: signature,
            termsVersion: approvalData.terms_version,
            privacyVersion: approvalData.privacy_version,
          }),
        }).then((res) => res.ok);
        if (!signatureSaved) {
          setError("שמירת החתימה נכשלה. אפשר לנסות שוב.");
          return;
        }
      }
      const paddle = await loadPaddle(paddleCustomerId);
      if (!paddle) {
        setError(CHECKOUT_FAILED);
        return;
      }
      paddle.Checkout.open({
        transactionId,
        // Passing data replaces what the payment already carries, so only a
        // new approval is added.
        ...(approvalData ? { customData: approvalData } : {}),
        settings: {
          displayMode: "overlay",
          variant: "one-page",
          showAddDiscounts: true,
          ...(checkoutLocale() ? { locale: checkoutLocale() } : {}),
          successUrl: `${window.location.origin}/welcome?paid=1`,
        },
      });
      bindCheckoutEscape(paddle);
    } catch {
      setError(CHECKOUT_FAILED);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-[2rem] border border-white/80 bg-white/85 p-8 text-center shadow-xl shadow-violet-900/5">
      <h1 className="text-3xl font-extrabold text-slate-900">תשלום</h1>
      {isSandbox ? (
        <p className="mt-3 text-sm font-semibold text-amber-800">
          סביבת בדיקה של Paddle (Sandbox). אין חיוב אמיתי.
        </p>
      ) : null}
      {canPay ? (
        <div className="mx-auto mt-6 max-w-lg">
          {askApproval ? (
            <LegalCheckbox
              id="pay-legal"
              checked={approved}
              onChange={(checked) => {
                setApproved(checked);
                if (checked) setApprovalError("");
              }}
              error={approvalError}
              withRefunds
              requireSignature
              signature={signature}
              onSignatureChange={(dataUrl) => {
                setSignature(dataUrl);
                if (dataUrl) setSignatureError("");
              }}
              signatureError={signatureError}
            />
          ) : null}
          <p className="mt-4 text-right text-sm leading-6 text-slate-700">
            המנוי מתחדש ומחויב אוטומטית בכל חודש, עד לביטול. אפשר לבטל בכל עת בעמוד{" "}
            <Link href="/cancel" className="font-semibold text-violet-800 underline underline-offset-2">
              ביטול עסקה
            </Link>
            .
          </p>
          <button
            type="button"
            onClick={openCheckout}
            disabled={busy}
            className="mt-6 w-full rounded-full gradient-bg px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-violet-500/30 disabled:opacity-70"
          >
            {busy ? "פתיחת הקופה…" : "המשך לתשלום"}
          </button>
          {error ? (
            <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800">
              {error}
            </p>
          ) : null}
          <p className="mt-4 text-sm text-slate-600">
            חלון התשלום של Paddle אינו זמין בעברית, ומוצג באנגלית או בשפת הדפדפן.
          </p>
        </div>
      ) : (
        <p className="mt-4 text-slate-700">
          {isPaddleConfigured
            ? "חסר מזהה תשלום. אפשר לבחור מסלול מדף המחירון."
            : "הקופה עדיין לא מחוברת."}
        </p>
      )}
      <p className="mt-6">
        <Link
          href="/prices"
          className="text-sm font-semibold text-violet-800 underline-offset-2 hover:underline"
        >
          חזרה למחירון
        </Link>
      </p>
    </div>
  );
}
