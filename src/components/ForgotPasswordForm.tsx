"use client";

import { useId, useState } from "react";
import { hebrewError } from "@/lib/hebrew-error";

const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition-colors focus:border-violet-700 focus:ring-4 focus:ring-violet-200";

export default function ForgotPasswordForm() {
  const formId = useId();
  const emailId = `${formId}-email`;
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");

    setBusy(true);
    try {
      const response = await fetch("/api/auth/password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!response.ok || !data?.ok) throw new Error(data?.error);
      setInfo(
        "אם החשבון קיים, יישלח לאימייל קישור לבחירת סיסמה חדשה. הקישור עובד פעם אחת. אם הוא לא הגיע תוך דקה, כדאי לבדוק בספאם."
      );
    } catch (err) {
      setError(hebrewError(err, "לא הצלחנו לשלוח את הקישור כרגע. אפשר לנסות שוב."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-7 space-y-4">
      <div>
        <label htmlFor={emailId} className="mb-1.5 block text-sm font-semibold text-slate-800">
          אימייל <span aria-hidden="true">*</span>
          <span className="sr-only"> (חובה)</span>
        </label>
        <input
          id={emailId}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputCls}
          placeholder="אימייל"
          autoComplete="email"
          required
          dir="ltr"
        />
      </div>
      {error ? (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
      {info ? (
        <p role="status" className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800">
          {info}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-xl gradient-bg px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-violet-500/30 disabled:opacity-60"
      >
        {busy ? "שליחה…" : "שליחת קישור לאיפוס"}
      </button>
    </form>
  );
}
