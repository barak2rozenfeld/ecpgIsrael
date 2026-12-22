"use client";

import { initializePaddle, type Paddle } from "@paddle/paddle-js";
import { useEffect, useState, type ReactNode } from "react";
import {
  isPaddleConfigured,
  paddleClientToken,
  paddleEnvironment,
} from "@/lib/paddle";

let paddlePromise: Promise<Paddle | undefined> | null = null;

function loadPaddle() {
  if (!paddlePromise) {
    paddlePromise = initializePaddle({
      token: paddleClientToken,
      environment: paddleEnvironment,
    });
  }
  return paddlePromise;
}

export default function PaddleCheckoutButton({
  priceId,
  discountCode,
  className,
  children,
}: {
  priceId: string;
  discountCode?: string;
  className: string;
  children: ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isPaddleConfigured) return;
    loadPaddle()
      .then((paddle) => {
        if (paddle) setReady(true);
      })
      .catch(() => {
        setError("לא ניתן לפתוח את הקופה כרגע");
      });
  }, []);

  async function openCheckout() {
    setError("");
    try {
      const paddle = await loadPaddle();
      if (!paddle) {
        setError("לא ניתן לפתוח את הקופה כרגע");
        return;
      }
      paddle.Checkout.open({
        items: [{ priceId, quantity: 1 }],
        ...(discountCode ? { discountCode } : {}),
        settings: {
          variant: "one-page",
          successUrl: `${window.location.origin}/checkout/success`,
        },
      });
    } catch {
      setError("לא ניתן לפתוח את הקופה כרגע");
    }
  }

  if (!isPaddleConfigured) {
    return (
      <a href="/signup" className={className}>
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
        <p role="alert" className="mt-2 text-center text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
