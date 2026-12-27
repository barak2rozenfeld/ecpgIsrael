"use client";

import { hebrewError } from "@/lib/hebrew-error";
import { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { safeNextPath } from "@/lib/after-login";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { emailIssue } from "@/lib/validate";

const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition-colors focus:border-violet-700 focus:ring-4 focus:ring-violet-200";

const WRONG_PASSWORD = "אימייל או סיסמה שגויים";

/** Sign in with a password. New accounts and email codes are in JoinForm. */
export default function AuthForm({ notice, codeHref }: { notice?: string; codeHref: string }) {
  const router = useRouter();
  const formId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const wrongPassword = error === WRONG_PASSWORD;

  const emailId = `${formId}-email`;
  const passwordId = `${formId}-password`;
  const errorId = `${formId}-error`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!isSupabaseConfigured) {
      setError("ההתחברות עדיין לא הופעלה. נפתח אותה בקרוב.");
      return;
    }

    const emailProblem = emailIssue(email);
    if (emailProblem) {
      setEmailError(emailProblem);
      document.getElementById(emailId)?.focus();
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      const next = new URLSearchParams(window.location.search).get("next");
      router.push(safeNextPath(next));
      router.refresh();
    } catch (err) {
      setError(translateAuthError((err as Error).message));
      // The clicked button is disabled meanwhile, so the focus would be lost.
      document.getElementById(passwordId)?.focus();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-5 py-14">
      <div className="w-full rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-2xl shadow-violet-900/10 backdrop-blur">
        <div className="flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl gradient-bg text-white shadow-lg shadow-violet-500/30">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-7 w-7"
              aria-hidden
            >
              <path d="M4 7V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2" />
              <path d="M4 7h16v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Z" />
              <path d="M8 11h8M8 15h5" />
            </svg>
          </span>
          <h1 className="mt-5 text-2xl font-extrabold text-slate-900">התחברות</h1>
          <p className="mt-2 text-sm text-slate-700">
            אחרי ההתחברות אפשר למלא דוח. במסלול מקצועי ובמסלול ארגוני הדוח נשמר אוטומטית, ואפשר לחזור אליו בעמוד הדוחות שלי.
          </p>
          {notice ? (
            <p role="status" className="mt-3 rounded-xl bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-950">
              {notice}
            </p>
          ) : null}
        </div>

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
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError("");
              }}
              onBlur={() => setEmailError(emailIssue(email))}
              className={inputCls}
              placeholder="אימייל"
              autoComplete="email"
              required
              aria-required="true"
              aria-invalid={Boolean(emailError) || wrongPassword}
              aria-describedby={emailError ? `${emailId}-error` : wrongPassword ? errorId : undefined}
              dir="ltr"
            />
            {emailError ? (
              <p id={`${emailId}-error`} role="alert" className="mt-1.5 text-sm font-semibold text-rose-800">
                {emailError}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor={passwordId} className="mb-1.5 block text-sm font-semibold text-slate-800">
              סיסמה <span aria-hidden="true">*</span>
              <span className="sr-only"> (חובה)</span>
            </label>
            <div className="relative">
              <input
                id={passwordId}
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputCls} pl-11`}
                placeholder="סיסמה"
                autoComplete="current-password"
                required
                aria-required="true"
                aria-invalid={wrongPassword}
                aria-describedby={wrongPassword ? errorId : undefined}
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? "הסתרת סיסמה" : "הצגת סיסמה"}
                aria-pressed={show}
                className="absolute inset-y-0 left-0 flex w-11 items-center justify-center text-slate-600 hover:text-violet-800"
              >
                {show ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden>
                    <path d="M3 3l18 18" />
                    <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                    <path d="M9.4 5.1A9 9 0 0 1 21 12a9.7 9.7 0 0 1-2.3 3" />
                    <path d="M6.1 6.1A9.7 9.7 0 0 0 3 12a9 9 0 0 0 12 6.2" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden>
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <p className="text-left text-sm">
            <Link href="/forgot-password" className="font-semibold text-violet-800 underline-offset-2 hover:underline">
              שכחתי סיסמה
            </Link>
          </p>

          {error && (
            <p id={errorId} role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl gradient-bg px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-violet-500/30 transition-transform hover:scale-[1.02] disabled:opacity-60"
          >
            {busy ? "רגע…" : "כניסה"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-700">
          עדיין אין חשבון, או שאין סיסמה?{" "}
          <Link href={codeHref} className="font-semibold text-violet-800 underline-offset-2 hover:underline">
            כניסה עם קוד לאימייל
          </Link>
        </p>
      </div>
    </div>
  );
}

function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return WRONG_PASSWORD;
  if (m.includes("email not confirmed")) {
    return "החשבון עוד לא אומת. אפשר להשלים את זה בכניסה עם קוד לאימייל.";
  }
  if (m.includes("rate limit") || m.includes("for security")) {
    return "בוצעו יותר מדי ניסיונות. אפשר לנסות שוב בעוד כמה דקות.";
  }
  return hebrewError({ message }, "אירעה שגיאה. אפשר לנסות שוב.");
}
