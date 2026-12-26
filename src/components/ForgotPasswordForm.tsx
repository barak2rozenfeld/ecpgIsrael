"use client";

import { useId, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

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

    if (!isSupabaseConfigured) {
      setError("שחזור הסיסמה עדיין לא הופעל.");
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (error) throw error;
      setInfo(
        "אם החשבון קיים, יישלח לאימייל קישור לבחירת סיסמה חדשה. הקישור עובד פעם אחת בלבד."
      );
    } catch (err) {
      const message = ((err as Error).message || "").toLowerCase();
      setError(
        message.includes("rate limit") || message.includes("for security")
          ? "נשלחו יותר מדי בקשות. אפשר לנסות שוב בעוד כמה דקות."
          : "לא הצלחנו לשלוח את הקישור כרגע. אפשר לנסות שוב."
      );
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
