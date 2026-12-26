"use client";

import { useId, useState } from "react";

/** Turn marketing email on or off. Each change is recorded. */
export default function MarketingChoice({ initial }: { initial: boolean }) {
  const id = useId();
  const [optIn, setOptIn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function change(next: boolean) {
    setBusy(true);
    setError("");
    setMessage("");
    setOptIn(next);
    try {
      const response = await fetch("/api/account/marketing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optIn: next }),
      });
      if (!response.ok) throw new Error();
      setMessage(next ? "הדיוור אושר." : "הדיוור בוטל. לא יישלחו עדכונים שיווקיים.");
    } catch {
      setOptIn(!next);
      setError("לא הצלחנו לשמור את הבחירה. אפשר לנסות שוב.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-10 border-t border-violet-100 pt-8">
      <h2 className="text-2xl font-extrabold text-slate-900">דיוור</h2>
      <div className="mt-4 flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={optIn}
          disabled={busy}
          onChange={(e) => void change(e.target.checked)}
          className="mt-0.5 h-6 w-6 shrink-0 rounded border-slate-500 text-violet-700"
        />
        <label htmlFor={id} className="text-sm leading-6 text-slate-800">
          אפשר לשלוח לאימייל עדכונים, הטבות ודיוור שיווקי. מיילים על החשבון ועל התשלום
          נשלחים בכל מקרה.
        </label>
      </div>
      <p role="status" className="mt-2 text-sm font-semibold text-emerald-800">
        {message}
      </p>
      {error ? (
        <p role="alert" className="mt-2 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
    </section>
  );
}
