"use client";

import { initializePaddle, type Paddle } from "@paddle/paddle-js";
import {
  isPaddleConfigured,
  paddleClientToken,
  paddleEnvironment,
} from "@/lib/paddle";

/** Sent on the window when the payment window was closed without paying. */
export const CHECKOUT_CLOSED_EVENT = "dh:checkout-closed";
let paid = false;

let paddlePromise: Promise<Paddle | undefined> | null = null;
let loadedCustomerId: string | null = null;

function retainCustomerId(paddleCustomerId?: string | null) {
  return paddleCustomerId?.startsWith("ctm_") ? paddleCustomerId : null;
}

/**
 * Paddle opens the checkout by itself when the address holds "_ptxn". Here the
 * terms come first, so the address is cleaned while Paddle starts and is put
 * back right after.
 */
function hidePaymentLink() {
  const address = new URL(window.location.href);
  if (!address.searchParams.has("_ptxn")) return () => {};
  const original = address.toString();
  address.searchParams.delete("_ptxn");
  const cleaned = address.toString();
  window.history.replaceState(window.history.state, "", cleaned);
  return () => {
    if (window.location.href === cleaned) {
      window.history.replaceState(window.history.state, "", original);
    }
  };
}

export function loadPaddle(paddleCustomerId?: string | null) {
  if (!isPaddleConfigured) {
    return Promise.resolve(undefined);
  }

  const nextCustomerId = retainCustomerId(paddleCustomerId);
  if (!paddlePromise || loadedCustomerId !== nextCustomerId) {
    loadedCustomerId = nextCustomerId;
    const showPaymentLink = hidePaymentLink();
    paddlePromise = initializePaddle({
      token: paddleClientToken,
      environment: paddleEnvironment,
      pwCustomer: nextCustomerId ? { id: nextCustomerId } : {},
      eventCallback: (event) => {
        if (event.name === "checkout.closed" && !paid) {
          window.dispatchEvent(new Event(CHECKOUT_CLOSED_EVENT));
        }
        if (event.name !== "checkout.completed") return;
        paid = true;
        const transactionId = event.data?.transaction_id;
        if (!transactionId) return;
        try {
          sessionStorage.setItem("dh-paid-txn", transactionId);
          // The signup form opens with the email that paid.
          const paidEmail = event.data?.customer?.email;
          if (paidEmail) sessionStorage.setItem("dh-paid-email", paidEmail);
        } catch {
          /* storage is blocked */
        }
        const url = new URL("/welcome", window.location.origin);
        url.searchParams.set("paid", "1");
        url.searchParams.set("_ptxn", transactionId);
        window.location.assign(url.toString());
      },
    });
    // A failed load is not kept, so the next click tries again.
    const current = paddlePromise;
    current.then(showPaymentLink, showPaymentLink);
    const forget = () => {
      if (paddlePromise === current) paddlePromise = null;
    };
    current.then((paddle) => {
      if (!paddle) forget();
    }, forget);
  }
  return paddlePromise;
}
