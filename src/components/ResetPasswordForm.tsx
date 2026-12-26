"use client";

import { hebrewError } from "@/lib/hebrew-error";
import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { PASSWORD_HINT, PASSWORD_MIN_LENGTH, passwordIssue } from "@/lib/password";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition-colors focus:border-violet-700 focus:ring-4 focus:ring-violet-200";

export default function ResetPasswordForm() {
  const router = useRouter();
  const formId = useId();
  const passwordId = `${formId}-password`;
  const passwordHintId = `${formId}-password-hint`;
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!isSupabaseConfigured) {
      setError("שחזור הסיסמה עדיין לא הופעל.");
      return;
    }

    const passwordError = passwordIssue(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      router.push("/home");
      router.refresh();
    } catch (err) {
      const message = (err as Error).message || "";
      setError(
        message.toLowerCase().includes("password should be")
          ? "הסיסמה חייבת להיות לפחות 8 תווים, עם אות ומספר"
          : hebrewError(err, "אירעה שגיאה. אפשר לנסות שוב.")
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-7 space-y-4">
      <div>
        <label htmlFor={passwordId} className="mb-1.5 block text-sm font-semibold text-slate-800">
          סיסמה חדשה <span aria-hidden="true">*</span>
          <span className="sr-only"> (חובה)</span>
        </label>
        <input
          id={passwordId}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputCls}
          placeholder={PASSWORD_HINT}
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          required
          aria-describedby={passwordHintId}
        />
        <p id={passwordHintId} className="mt-1.5 text-sm text-slate-600">
          {PASSWORD_HINT}
        </p>
      </div>
      {error ? (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-xl gradient-bg px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-violet-500/30 disabled:opacity-60"
      >
        {busy ? "שמירה…" : "שמירת סיסמה חדשה"}
      </button>
    </form>
  );
}
