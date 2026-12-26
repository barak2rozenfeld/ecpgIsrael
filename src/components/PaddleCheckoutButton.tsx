"use client";

import { useEffect, useState, type ReactNode } from "react";
import { isPaddleConfigured } from "@/lib/paddle";
import { loadPaddle } from "@/lib/paddle-browser";
import { bindCheckoutEscape, checkoutLocale } from "@/lib/paddle-checkout";

export default function PaddleCheckoutButton({
  priceId,
  customerEmail,
  paddleCustomerId,
  className,
  children,
}: {
  priceId: string;
  customerEmail?: string;
  paddleCustomerId?: string;
  className: string;
  children: ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isPaddleConfigured) return;
    loadPaddle(paddleCustomerId)
      .then((paddle) => {
        if (paddle) setReady(true);
      })
      .catch(() => {
        setError("לא ניתן לפתוח את הקופה כרגע");
      });
  }, [paddleCustomerId]);

  async function openCheckout() {
    setError("");
    try {
      const paddle = await loadPaddle(paddleCustomerId);
      if (!paddle) {
        setError("לא ניתן לפתוח את הקופה כרגע");
        return;
      }
      paddle.Checkout.open({
        items: [{ priceId, quantity: 1 }],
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
      setError("לא ניתן לפתוח את הקופה כרגע");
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
        disabled={!ready}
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
