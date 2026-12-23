"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition-colors focus:border-violet-700 focus:ring-4 focus:ring-violet-200";

export default function ResetPasswordForm() {
  const router = useRouter();
  const formId = useId();
  const passwordId = `${formId}-password`;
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

    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      router.push("/account");
      router.refresh();
    } catch (err) {
      setError((err as Error).message || "אירעה שגיאה. אפשר לנסות שוב.");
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
          placeholder="לפחות 6 תווים"
          autoComplete="new-password"
          minLength={6}
          required
        />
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
