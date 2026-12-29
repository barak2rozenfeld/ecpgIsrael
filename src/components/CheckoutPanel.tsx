"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import LegalCheckbox from "@/components/LegalCheckbox";
import { isPaddleConfigured } from "@/lib/paddle";
import { CHECKOUT_CLOSED_EVENT, loadPaddle } from "@/lib/paddle-browser";
import { bindCheckoutEscape, checkoutLocale } from "@/lib/paddle-checkout";
import type { BuyablePlan } from "@/lib/plan-choice";

const CHECKOUT_FAILED =
  "לא ניתן לפתוח את הקופה כרגע. אפשר לרענן את העמוד, או לבדוק שחוסם פרסומות לא חוסם את Paddle.";
const linkCls = "font-semibold text-violet-800 underline underline-offset-2";

/** The summary before payment. The account email is locked in the checkout. */
export default function CheckoutPanel({
  plan,
  planName,
  price,
  email,
  needsApproval,
  paddleCustomerId,
}: {
  plan: BuyablePlan;
  planName: string;
  price: string;
  email: string;
  /** Only for an account that has no approval on record. */
  needsApproval: boolean;
  paddleCustomerId?: string;
}) {
  const router = useRouter();
  const [approved, setApproved] = useState(false);
  const [approvalError, setApprovalError] = useState("");
  const [signature, setSignature] = useState<string | null>(null);
  const [signatureError, setSignatureError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [left, setLeft] = useState(false);

  useEffect(() => {
    const onClosed = () => setLeft(true);
    window.addEventListener(CHECKOUT_CLOSED_EVENT, onClosed);
    return () => window.removeEventListener(CHECKOUT_CLOSED_EVENT, onClosed);
  }, []);

  useEffect(() => {
    // Loaded ahead of time. A failure is shown only when the button is used.
    if (isPaddleConfigured) loadPaddle(paddleCustomerId).catch(() => {});
  }, [paddleCustomerId]);

  async function openCheckout() {
    setError("");
    setLeft(false);
    if (needsApproval && !approved) {
      setApprovalError("כדי להמשיך לתשלום צריך לאשר את התנאים.");
      document.getElementById("checkout-legal")?.focus();
      return;
    }
    if (needsApproval && !signature) {
      setSignatureError("נא לחתום לפני המעבר לתשלום.");
      document.getElementById("checkout-legal-signature")?.focus();
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan,
          ...(needsApproval ? { acceptedLegal: approved, signatureDataUrl: signature } : {}),
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        alreadyPaid?: boolean;
        priceId?: string;
        email?: string;
        customData?: Record<string, string>;
        error?: string;
      } | null;
      if (data?.alreadyPaid) {
        router.push("/home#subscription");
        return;
      }
      if (!response.ok || !data?.ok || !data.priceId || !data.email) {
        setError(data?.error || CHECKOUT_FAILED);
        return;
      }
      const paddle = await loadPaddle(paddleCustomerId);
      if (!paddle) {
        setError(CHECKOUT_FAILED);
        return;
      }
      paddle.Checkout.open({
        items: [{ priceId: data.priceId, quantity: 1 }],
        customer: { email: data.email },
        customData: data.customData,
        settings: {
          displayMode: "overlay",
          variant: "one-page",
          showAddDiscounts: true,
          allowLogout: false,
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
    <div className="rounded-[2rem] border border-white/80 bg-white/85 p-8 text-right shadow-xl shadow-violet-900/5">
      <h1 className="text-center text-3xl font-extrabold text-slate-900">סיכום לפני תשלום</h1>
      <dl className="mt-6 space-y-2 rounded-2xl bg-violet-50 px-5 py-4 text-slate-800">
        <div className="flex justify-between gap-3">
          <dt className="font-semibold">מסלול</dt>
          <dd>{planName}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="font-semibold">מחיר</dt>
          <dd>{price} לחודש</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-x-3">
          <dt className="font-semibold">חשבון</dt>
          <dd dir="ltr" className="break-all">{email}</dd>
        </div>
      </dl>
      <p className="mt-4 text-sm leading-6 text-slate-700">
        המנוי מתחדש ומחויב אוטומטית בכל חודש, עד לביטול. אפשר לבטל בכל עת מהאזור שלי או בעמוד{" "}
        <Link href="/cancel" className={linkCls}>
          ביטול עסקה
        </Link>
        . פרטים ב
        <Link href="/refunds" target="_blank" className={linkCls}>
          מדיניות ההחזרים<span className="sr-only"> (נפתח בחלון חדש)</span>
        </Link>
        .
      </p>
      {needsApproval ? (
        <div className="mt-5">
          <LegalCheckbox
            id="checkout-legal"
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
        </div>
      ) : null}
      <div role="status">
        {left ? (
          <p className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-950">
            חלון התשלום נסגר והתשלום לא הושלם. החשבון נשמר, ואפשר להמשיך לתשלום עכשיו או מאוחר יותר מהאזור שלי. אין צורך להירשם שוב.
          </p>
        ) : null}
      </div>
      {isPaddleConfigured ? (
        <button
          type="button"
          onClick={openCheckout}
          disabled={busy}
          className="mt-6 w-full rounded-full gradient-bg px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-violet-500/30 disabled:opacity-70"
        >
          {busy ? "פתיחת הקופה…" : left ? "חזרה לתשלום" : "לתשלום מאובטח"}
        </button>
      ) : (
        <p className="mt-6 text-center text-slate-700">הקופה עדיין לא מחוברת.</p>
      )}
      {error ? (
        <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
      <p className="mt-4 text-center text-sm text-slate-600">
        חלון התשלום של Paddle אינו זמין בעברית, ומוצג באנגלית או בשפת הדפדפן.
      </p>
      <p className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-center text-sm">
        <Link href="/prices" className={linkCls}>
          בחירת מסלול אחר
        </Link>
        <Link href="/home" className={linkCls}>
          {left ? "לאזור שלי" : "להשלים מאוחר יותר"}
        </Link>
      </p>
    </div>
  );
}
