"use client";

import { initializePaddle } from "@paddle/paddle-js";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  isPaddleConfigured,
  paddleClientToken,
  paddleEnvironment,
} from "@/lib/paddle";

export default function PayCheckout() {
  const params = useSearchParams();
  const [message, setMessage] = useState("פותחים את הקופה…");

  useEffect(() => {
    const transactionId = params.get("_ptxn");
    if (!isPaddleConfigured) {
      setMessage("הקופה עדיין לא מחוברת.");
      return;
    }
    if (!transactionId) {
      setMessage("חסר מזהה עסקה. אפשר לבחור מסלול מדף המחירון.");
      return;
    }

    initializePaddle({
      token: paddleClientToken,
      environment: paddleEnvironment,
    })
      .then((paddle) => {
        if (!paddle) {
          setMessage("לא ניתן לפתוח את הקופה כרגע.");
          return;
        }
        paddle.Checkout.open({
          transactionId,
          settings: {
            variant: "one-page",
            successUrl: `${window.location.origin}/checkout/success`,
          },
        });
        setMessage("הקופה נפתחה. אם החלון לא מופיע, רעננו את הדף.");
      })
      .catch(() => {
        setMessage("לא ניתן לפתוח את הקופה כרגע.");
      });
  }, [params]);

  return (
    <div className="rounded-[2rem] border border-white/80 bg-white/85 p-8 text-center shadow-xl shadow-violet-900/5">
      <h1 className="text-3xl font-extrabold text-slate-900">תשלום</h1>
      <p className="mt-4 text-slate-700">{message}</p>
    </div>
  );
}
