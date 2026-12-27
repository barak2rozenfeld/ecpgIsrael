"use client";

import { useId, useState } from "react";

const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-slate-900 outline-none focus:border-violet-700 focus:ring-4 focus:ring-violet-200";

/** Send the confirmation email again, for an account that is not confirmed yet. */
export default function ResendConfirmation({ email }: { email: string }) {
  const inputId = useId();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(email);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function send() {
    const address = (open ? value : email || value).trim();
    if (!address) {
      setOpen(true);
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/auth/resend-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: address }),
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
        error?: string;
      } | null;
      if (!response.ok || !data?.ok) {
        setError(
          response.status === 429
            ? "היו יותר מדי ניסיונות. אפשר לנסות שוב בעוד שעה."
            : data?.error || "לא הצלחנו לשלוח את המייל כרגע. אפשר לנסות שוב."
        );
        return;
      }
      setMessage(
        data.message ||
          "אם האימייל הזה ממתין לאישור, יישלח אליו מייל חדש עם קישור. יש לפתוח את הקישור באותו דפדפן שבו נרשמת."
      );
    } catch {
      setError("לא הצלחנו לשלוח את המייל כרגע. אפשר לנסות שוב.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl bg-violet-50 px-4 py-3 text-sm text-violet-950">
      {open ? (
        <label htmlFor={inputId} className="mb-1.5 block font-semibold">
          האימייל שנרשם
          <input
            id={inputId}
            type="email"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className={`mt-1.5 ${inputCls}`}
            dir="ltr"
            autoComplete="email"
          />
        </label>
      ) : null}
      <button
        type="button"
        onClick={() => void send()}
        disabled={busy}
        className="font-bold underline-offset-2 hover:underline disabled:opacity-60"
      >
        {busy ? "שליחה…" : "שליחת מייל אישור חדש"}
      </button>
      {message ? (
        <p role="status" className="mt-2 font-semibold text-emerald-800">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
