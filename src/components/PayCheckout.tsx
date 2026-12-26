"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { isPaddleConfigured, isSandbox } from "@/lib/paddle";
import { loadPaddle } from "@/lib/paddle-browser";
import { bindCheckoutEscape, checkoutLocale } from "@/lib/paddle-checkout";

export default function PayCheckout({
  paddleCustomerId,
}: {
  paddleCustomerId?: string;
}) {
  const params = useSearchParams();
  const transactionId = params.get("_ptxn");
  const [message, setMessage] = useState(() => {
    if (!isPaddleConfigured) return "הקופה עדיין לא מחוברת.";
    if (!transactionId) return "חסר מזהה עסקה. אפשר לבחור מסלול מדף המחירון.";
    return "פתיחת הקופה…";
  });

  useEffect(() => {
    if (!isPaddleConfigured || !transactionId) return;

    loadPaddle(paddleCustomerId)
      .then((paddle) => {
        if (!paddle) {
          setMessage("לא ניתן לפתוח את הקופה כרגע.");
          return;
        }
        paddle.Checkout.open({
          transactionId,
          settings: {
            displayMode: "overlay",
            variant: "one-page",
            showAddDiscounts: true,
            ...(checkoutLocale() ? { locale: checkoutLocale() } : {}),
            successUrl: `${window.location.origin}/welcome`,
          },
        });
        bindCheckoutEscape(paddle);
        setMessage("הקופה נפתחה. אם החלון לא מופיע, אפשר לרענן את הדף.");
      })
      .catch(() => {
        setMessage("לא ניתן לפתוח את הקופה כרגע.");
      });
  }, [transactionId, paddleCustomerId]);

  return (
    <div className="rounded-[2rem] border border-white/80 bg-white/85 p-8 text-center shadow-xl shadow-violet-900/5">
      <h1 className="text-3xl font-extrabold text-slate-900">תשלום</h1>
      {isSandbox ? (
        <p className="mt-3 text-sm font-semibold text-amber-800">
          סביבת בדיקה של Paddle (Sandbox). אין חיוב אמיתי.
        </p>
      ) : null}
      <p className="mt-4 text-slate-700">{message}</p>
      <p className="mt-3 text-sm text-slate-600">
        חלון התשלום של Paddle מוצג באנגלית.
      </p>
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
