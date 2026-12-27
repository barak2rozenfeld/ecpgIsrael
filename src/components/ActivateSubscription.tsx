"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { site } from "@/lib/site";

const TRIES = 20;
const PAUSE_MS = 3000;

/** Waits for the subscription to open after payment, then goes into the account. */
export default function ActivateSubscription({ transactionId }: { transactionId: string | null }) {
  const router = useRouter();
  const [state, setState] = useState<"working" | "slow" | "other">("working");
  const [round, setRound] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const changed = useRef(false);

  useEffect(() => {
    // The button that was clicked disappears, so the new title takes the focus.
    if (changed.current) headingRef.current?.focus();
    changed.current = true;
  }, [state]);

  useEffect(() => {
    let stopped = false;
    async function check() {
      // Paddle's return address can replace ours, so the number is also kept here.
      let id = transactionId;
      try {
        id ??= sessionStorage.getItem("dh-paid-txn");
      } catch {
        /* storage is blocked */
      }
      for (let attempt = 0; attempt < TRIES && !stopped; attempt += 1) {
        try {
          const response = await fetch("/api/checkout/activate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(id ? { transactionId: id } : {}),
          });
          const data = (await response.json()) as { state?: "active" | "pending" | "other" };
          if (stopped) return;
          if (data.state === "active") {
            router.replace("/home");
            router.refresh();
            return;
          }
          if (data.state === "other") {
            setState("other");
            return;
          }
        } catch {
          /* no connection for a moment, so it is tried again */
        }
        await new Promise((resolve) => window.setTimeout(resolve, PAUSE_MS));
      }
      if (!stopped) setState("slow");
    }
    void check();
    return () => {
      stopped = true;
    };
  }, [transactionId, round, router]);

  const contact = (
    <a
      href={`mailto:${site.email}?subject=${encodeURIComponent("עזרה אחרי תשלום, דוח הדרכה")}`}
      className="font-semibold text-violet-800 underline underline-offset-2"
      dir="ltr"
    >
      {site.email}
    </a>
  );

  return (
    <div className="space-y-4 text-slate-700">
      {state === "working" ? (
        <>
          <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-extrabold text-slate-900">
            הפעלת המנוי…
          </h1>
          <p role="status">זה לוקח כמה שניות. אין צורך לשלם שוב או לרענן.</p>
          <span
            aria-hidden="true"
            className="mx-auto block h-10 w-10 animate-spin rounded-full border-4 border-violet-200 border-t-violet-700 motion-reduce:animate-none"
          />
        </>
      ) : state === "slow" ? (
        <>
          <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-extrabold text-slate-900">
            ההפעלה עוד לא הושלמה
          </h1>
          <p>זה נמשך יותר מהרגיל. אם שולם, אין צורך לשלם שוב.</p>
          <p>אפשר לבדוק שוב, או לכתוב ל־{contact}.</p>
          <button
            type="button"
            onClick={() => {
              setState("working");
              setRound((value) => value + 1);
            }}
            className="rounded-full gradient-bg px-6 py-3 text-base font-bold text-white"
          >
            לבדוק שוב
          </button>
        </>
      ) : (
        <>
          <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-extrabold text-slate-900">
            התשלום שייך לאימייל אחר
          </h1>
          <p>
            התשלום לא נעשה עם האימייל של החשבון המחובר. אפשר לצאת ולהיכנס עם האימייל שבו
            שולם, או לכתוב ל־{contact}.
          </p>
          <Link href="/home" className="inline-flex rounded-full border border-violet-200 bg-white px-6 py-3 font-semibold text-violet-800">
            לאזור שלי
          </Link>
        </>
      )}
    </div>
  );
}
