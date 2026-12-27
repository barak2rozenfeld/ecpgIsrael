"use client";

import { useEffect, useState, type ReactNode } from "react";
import { checkoutApprovalData } from "@/lib/checkout-approval";
import { isPaddleConfigured } from "@/lib/paddle";
import { loadPaddle } from "@/lib/paddle-browser";
import { bindCheckoutEscape, checkoutLocale } from "@/lib/paddle-checkout";

const CHECKOUT_FAILED =
  "לא ניתן לפתוח את הקופה כרגע. אפשר לרענן את העמוד, או לבדוק שחוסם פרסומות לא חוסם את Paddle.";

export default function PaddleCheckoutButton({
  priceId,
  customerEmail,
  paddleCustomerId,
  approved,
  onNeedApproval,
  openRequest = 0,
  className,
  children,
}: {
  priceId: string;
  customerEmail?: string;
  paddleCustomerId?: string;
  /** The terms were approved on this screen. The checkout stays closed without it. */
  approved: boolean;
  onNeedApproval: () => void;
  /** Incremented after the buyer approves, so this button can open checkout. */
  openRequest?: number;
  className: string;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Loaded ahead of time. A failure is shown only when the button is used.
    if (isPaddleConfigured) loadPaddle(paddleCustomerId).catch(() => {});
  }, [paddleCustomerId]);

  useEffect(() => {
    if (!openRequest || !approved) return;
    void openCheckout();
    // Open only when the parent asks, after the terms step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openRequest]);

  async function openCheckout() {
    setError("");
    if (!approved) {
      onNeedApproval();
      return;
    }
    setBusy(true);
    try {
      const paddle = await loadPaddle(paddleCustomerId);
      if (!paddle) {
        setError(CHECKOUT_FAILED);
        return;
      }
      paddle.Checkout.open({
        items: [{ priceId, quantity: 1 }],
        customData: checkoutApprovalData(),
        ...(customerEmail ? { customer: { email: customerEmail } } : {}),
        settings: {
          displayMode: "overlay",
          variant: "one-page",
          showAddDiscounts: true,
          // A signed-in buyer pays with the email of the account.
          ...(customerEmail ? { allowLogout: false } : {}),
          ...(checkoutLocale() ? { locale: checkoutLocale() } : {}),
          successUrl: `${window.location.origin}/welcome`,
        },
      });
      bindCheckoutEscape(paddle);
    } catch {
      setError(CHECKOUT_FAILED);
    } finally {
      setBusy(false);
    }
  }

  if (!isPaddleConfigured) {
    return (
      <a href="/prices" className={className}>
        {children}
      </a>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={openCheckout}
        disabled={busy}
        className={`${className} w-full disabled:cursor-wait disabled:opacity-70`}
      >
        {children}
      </button>
      {error ? (
        // A light box, so the message is readable on the purple plan card too.
        <p role="alert" className="mt-2 rounded-xl bg-white px-3 py-2 text-center text-sm font-semibold text-red-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
