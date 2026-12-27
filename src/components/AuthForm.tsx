"use client";

import { hebrewError } from "@/lib/hebrew-error";
import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { safeNextPath } from "@/lib/after-login";
import { PASSWORD_HINT, PASSWORD_MIN_LENGTH, passwordIssue } from "@/lib/password";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { formatPhoneAsYouType, normalizePhone } from "@/lib/phone";
import { emailIssue } from "@/lib/validate";
import ResendConfirmation from "@/components/ResendConfirmation";
import LegalCheckbox from "@/components/LegalCheckbox";

type Mode = "login" | "signup";

const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition-colors focus:border-violet-700 focus:ring-4 focus:ring-violet-200";

/** The email of the payment that was made in this browser, if any. */
function readPaidEmail() {
  try {
    return sessionStorage.getItem("dh-paid-email") ?? "";
  } catch {
    return "";
  }
}

export default function AuthForm({
  mode,
  notice,
  linkProblem,
}: {
  mode: Mode;
  notice?: string;
  /** The email link failed, so a new confirmation may be needed. */
  linkProblem?: string | null;
}) {
  const router = useRouter();
  const formId = useId();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);
  const [signatureError, setSignatureError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [accountExists, setAccountExists] = useState(false);
  /** Signup created the account; it still needs the emailed link clicked. */
  const [confirmEmail, setConfirmEmail] = useState("");

  const isSignup = mode === "signup";
  const nameId = `${formId}-name`;
  const phoneId = `${formId}-phone`;
  const emailId = `${formId}-email`;
  const passwordId = `${formId}-password`;
  const passwordHintId = `${formId}-password-hint`;
  const legalId = `${formId}-legal`;
  const marketingId = `${formId}-marketing`;
  const errorId = `${formId}-error`;
  const infoId = `${formId}-info`;

  useEffect(() => {
    // Prefill the email that paid. It is removed when the tab closes.
    const timer = window.setTimeout(() => {
      const paidEmail = readPaidEmail();
      if (paidEmail) setEmail((current) => current || paidEmail);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    setAccountExists(false);

    if (!isSupabaseConfigured) {
      setError("ההרשמה עדיין לא הופעלה. נפתח אותה בקרוב.");
      return;
    }

    const emailProblem = emailIssue(email);
    if (emailProblem) {
      setEmailError(emailProblem);
      document.getElementById(emailId)?.focus();
      return;
    }

    let normalizedPhone = "";
    if (isSignup) {
      const passwordError = passwordIssue(password);
      if (passwordError) {
        setError(passwordError);
        return;
      }
      if (fullName.trim().length < 2) {
        setError("נא למלא שם מלא");
        return;
      }
      const phoneResult = normalizePhone(phone);
      if (!phoneResult.ok) {
        setPhoneError(phoneResult.error);
        document.getElementById(phoneId)?.focus();
        return;
      }
      normalizedPhone = phoneResult.phone;
      if (!acceptedLegal) {
        setError("כדי להירשם צריך לאשר את תנאי השימוש ואת מדיניות הפרטיות.");
        return;
      }
      if (!signature) {
        setSignatureError("נא לחתום לפני ההרשמה.");
        document.getElementById(legalId)?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
    }

    setBusy(true);
    try {
      const supabase = createClient();

      if (isSignup) {
        const response = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: email.trim(),
            password,
            fullName: fullName.trim(),
            phone: normalizedPhone,
            acceptedLegal,
            marketingOptIn,
            signatureDataUrl: signature,
          }),
        });
        const data = (await response.json()) as {
          ok?: boolean;
          code?: "check-email" | "needs-payment" | "account-exists" | "blocked" | "error";
          error?: string;
          redirect?: string;
          email?: string;
        };

        if (data.code === "needs-payment") {
          router.push(`${data.redirect || "/prices"}?from=signup`);
          return;
        }
        if (data.code === "account-exists") {
          setAccountExists(true);
          setError(data.error || "כבר יש חשבון עם האימייל הזה.");
          return;
        }
        if (!response.ok || !data.ok) {
          throw new Error(data.error || "signup failed");
        }

        // The account exists but is unconfirmed until the email link is
        // clicked, so there is nothing to sign into yet.
        setConfirmEmail(data.email || email.trim());
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setUnconfirmed(error.message.toLowerCase().includes("not confirmed"));
          throw error;
        }
        setUnconfirmed(false);
        const next = new URLSearchParams(window.location.search).get("next");
        router.push(safeNextPath(next));
        router.refresh();
      }
    } catch (err) {
      setError(translateAuthError((err as Error).message));
    } finally {
      setBusy(false);
    }
  }

  if (confirmEmail) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-5 py-14">
        <div className="w-full rounded-[2rem] border border-white/80 bg-white/85 p-8 text-center shadow-2xl shadow-violet-900/10 backdrop-blur">
          <h1 className="text-2xl font-extrabold text-slate-900">נשאר רק לאשר את האימייל</h1>
          <p className="mt-3 leading-7 text-slate-700">
            שלחנו מייל אישור לכתובת{" "}
            <span dir="ltr" className="font-semibold text-slate-900">
              {confirmEmail}
            </span>
            . אחרי לחיצה על הקישור שבמייל ייפתח חשבון מחובר.
          </p>
          <p className="mt-3 text-sm text-slate-600">המייל לא הגיע תוך כמה דקות? כדאי לבדוק גם בתיקיית הספאם.</p>
          <div className="mt-5">
            <ResendConfirmation email={confirmEmail} />
          </div>
        </div>
      </div>
    );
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
          <h1 className="mt-5 text-2xl font-extrabold text-slate-900">
            {isSignup ? "הרשמה" : "התחברות"}
          </h1>
          <p className="mt-2 text-sm text-slate-700">
            {isSignup
              ? "אפשר להירשם אחרי תשלום עם אותו אימייל, או אחרי הזמנה לארגון."
              : "אחרי ההתחברות אפשר למלא דוח. במסלול מקצועי ובמסלול ארגוני הדוח נשמר אוטומטית, ואפשר לחזור אליו בעמוד הדוחות שלי."}
          </p>
          {notice ? (
            <p role="status" className="mt-3 rounded-xl bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-950">
              {notice}
            </p>
          ) : null}
        </div>

        <form onSubmit={submit} className="mt-7 space-y-4">
          {isSignup && (
            <div>
              <label htmlFor={nameId} className="mb-1.5 block text-sm font-semibold text-slate-800">
                שם מלא <span aria-hidden="true">*</span>
                <span className="sr-only"> (חובה)</span>
              </label>
              <input
                id={nameId}
                value={fullName}
                aria-invalid={error.includes("שם מלא")}
                aria-describedby={error.includes("שם מלא") ? errorId : undefined}
                onChange={(e) => setFullName(e.target.value)}
                className={inputCls}
                placeholder="שם מלא"
                autoComplete="name"
                required
                aria-required="true"
              />
            </div>
          )}

          {isSignup && (
            <div>
              <label htmlFor={phoneId} className="mb-1.5 block text-sm font-semibold text-slate-800">
                טלפון
              </label>
              <input
                id={phoneId}
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(formatPhoneAsYouType(e.target.value));
                  if (phoneError) setPhoneError("");
                }}
                onBlur={() => {
                  const result = normalizePhone(phone);
                  if (!result.ok) {
                    setPhoneError(result.error);
                    return;
                  }
                  setPhone(result.phone);
                  setPhoneError("");
                }}
                maxLength={12}
                className={inputCls}
                placeholder="050-123-4567 (לא חובה)"
                autoComplete="tel"
                dir="ltr"
                aria-invalid={Boolean(phoneError)}
                aria-describedby={phoneError ? `${phoneId}-error` : undefined}
              />
              {phoneError ? (
                <p id={`${phoneId}-error`} role="alert" className="mt-1.5 text-sm font-semibold text-rose-800">
                  {phoneError}
                </p>
              ) : null}
            </div>
          )}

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
              aria-invalid={Boolean(emailError) || error.includes("אימייל")}
              aria-describedby={emailError ? `${emailId}-error` : error.includes("אימייל") ? errorId : undefined}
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
                placeholder={isSignup ? PASSWORD_HINT : "סיסמה"}
                autoComplete={isSignup ? "new-password" : "current-password"}
                minLength={isSignup ? PASSWORD_MIN_LENGTH : 6}
                required
                aria-required="true"
                aria-invalid={error.includes("סיסמה")}
                aria-describedby={
                  [isSignup ? passwordHintId : null, error.includes("סיסמה") ? errorId : null]
                    .filter(Boolean)
                    .join(" ") || undefined
                }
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
            {isSignup ? (
              <p id={passwordHintId} className="mt-1.5 text-sm text-slate-600">
                {PASSWORD_HINT}
              </p>
            ) : null}
          </div>

          {!isSignup ? (
            <p className="text-left text-sm">
              <Link
                href="/forgot-password"
                className="font-semibold text-violet-800 underline-offset-2 hover:underline"
              >
                שכחתי סיסמה
              </Link>
            </p>
          ) : (
            <div className="space-y-3">
              <LegalCheckbox
                id={legalId}
                checked={acceptedLegal}
                onChange={(checked) => {
                  setAcceptedLegal(checked);
                  if (checked) setError("");
                }}
                error={error.includes("תנאי השימוש") ? error : undefined}
                requireSignature
                signature={signature}
                onSignatureChange={(dataUrl) => {
                  setSignature(dataUrl);
                  if (dataUrl) setSignatureError("");
                }}
                signatureError={signatureError}
              />
              <div className="flex items-start gap-3">
                <input
                  id={marketingId}
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(e) => setMarketingOptIn(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-300 text-violet-700 focus:ring-violet-200"
                />
                <label htmlFor={marketingId} className="text-sm leading-6 text-slate-700">
                  אפשר לשלוח לאימייל עדכונים, הטבות ודיוור שיווקי. אין חובה לאשר,
                  ואפשר לבטל בכל עת.
                </label>
              </div>
            </div>
          )}

          {error && (
            <p id={errorId} role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800">
              {error}
            </p>
          )}
          {accountExists ? (
            <p className="rounded-xl bg-violet-50 px-4 py-2.5 text-sm font-semibold text-violet-950">
              <Link href="/login" className="underline-offset-2 hover:underline">
                מעבר להתחברות
              </Link>
              {" · "}
              <Link href="/forgot-password" className="underline-offset-2 hover:underline">
                שכחתי סיסמה
              </Link>
            </p>
          ) : null}
          {info && (
            <p id={infoId} role="status" className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800">
              {info}
            </p>
          )}
          {unconfirmed || linkProblem ? <ResendConfirmation email={email} /> : null}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl gradient-bg px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-violet-500/30 transition-transform hover:scale-[1.02] disabled:opacity-60"
          >
            {busy ? "רגע…" : isSignup ? "הרשמה" : "כניסה"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-700">
          {isSignup ? (
            <>
              כבר יש חשבון?{" "}
              <Link href="/login" className="font-semibold text-violet-800 underline-offset-2 hover:underline">
                התחברות
              </Link>
            </>
          ) : (
            <>
              עדיין אין חשבון? אחרי תשלום או אחרי הזמנה לארגון{" "}
              <Link href="/signup" className="font-semibold text-violet-800 underline-offset-2 hover:underline">
                אפשר להירשם
              </Link>
              . קודם{" "}
              <Link href="/prices" className="font-semibold text-violet-800 underline-offset-2 hover:underline">
                אפשר לבחור מסלול
              </Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "אימייל או סיסמה שגויים";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "כתובת האימייל כבר רשומה";
  if (m.includes("password should be")) return "הסיסמה חייבת להיות לפחות 8 תווים, עם אות ומספר";
  if (m.includes("pwned") || m.includes("leaked") || m.includes("compromised")) {
    return "הסיסמה הזו מופיעה ברשימת סיסמאות שדלפו. כדאי לבחור סיסמה אחרת.";
  }
  if (m.includes("email not confirmed")) return "יש לאשר קודם את מייל האימות";
  if (m.includes("rate limit") || m.includes("for security")) {
    return "בוצעו יותר מדי ניסיונות. אפשר לנסות שוב בעוד כמה דקות.";
  }
  return hebrewError({ message }, "אירעה שגיאה. אפשר לנסות שוב.");
}
