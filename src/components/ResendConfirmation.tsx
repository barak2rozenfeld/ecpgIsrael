"use client";

import { useId, useState } from "react";
import { createClient } from "@/lib/supabase/client";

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
      const supabase = createClient();
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: address,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (resendError) throw resendError;
      setMessage(
        "אם החשבון עוד לא אושר, יישלח אליו מייל אישור חדש. יש לפתוח את הקישור החדש באותו דפדפן."
      );
    } catch (err) {
      const detail = ((err as Error).message || "").toLowerCase();
      setError(
        detail.includes("rate") || detail.includes("seconds")
          ? "אפשר לשלוח מייל אישור פעם אחת בדקה. נא לנסות שוב בעוד רגע."
          : "לא הצלחנו לשלוח את המייל כרגע. אפשר לנסות שוב."
      );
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
