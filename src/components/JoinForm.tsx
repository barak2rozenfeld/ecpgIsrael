"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import LegalCheckbox from "@/components/LegalCheckbox";
import { PASSWORD_HINT, PASSWORD_MIN_LENGTH, passwordIssue } from "@/lib/password";
import { emailIssue } from "@/lib/validate";

type Step = "email" | "code" | "details" | "summary";

const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition-colors focus:border-violet-700 focus:ring-4 focus:ring-violet-200";
const buttonCls =
  "w-full rounded-xl gradient-bg px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-violet-500/30 transition-transform hover:scale-[1.02] disabled:opacity-60";
const linkCls = "font-semibold text-violet-800 underline underline-offset-2";

async function post(url: string, body: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => null)) as {
    ok?: boolean;
    status?: "signed-in" | "details" | "created";
    error?: string;
  } | null;
  if (!response.ok || !data?.ok) {
    throw new Error(data?.error || "אירעה שגיאה. אפשר לנסות שוב.");
  }
  return data;
}

/**
 * One screen for new and returning people: email, a code from the inbox, and
 * for a new account a name, a password, the one approval of the terms, and a
 * summary before the account is opened.
 */
export default function JoinForm({
  target,
  planName,
  planPrice,
}: {
  /** Where to go once signed in. */
  target: string;
  planName?: string;
  planPrice?: string;
}) {
  const id = useId();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [approved, setApproved] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** The field the error is about. Empty for a network or server problem. */
  const [errorField, setErrorField] = useState<"" | "email" | "code" | "name" | "password">("");
  const [legalError, setLegalError] = useState("");
  const [signatureError, setSignatureError] = useState("");
  const [info, setInfo] = useState("");
  const [wait, setWait] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    // The email that paid in this browser, if there was a payment first.
    const timer = window.setTimeout(() => {
      try {
        const paid = sessionStorage.getItem("dh-paid-email");
        if (paid) setEmail((current) => current || paid);
      } catch {
        /* storage is blocked */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    // A screen reader hears the title of each new step.
    if (moved.current) headingRef.current?.focus();
    moved.current = true;
  }, [step]);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  function fieldError(field: "email" | "code" | "name" | "password", message: string) {
    setError(message);
    setErrorField(field);
    document.getElementById(`${id}-${field}`)?.focus();
  }

  // After the button that was clicked is disabled, the focus would be lost.
  function focusCode() {
    window.setTimeout(() => document.getElementById(`${id}-code`)?.focus(), 0);
  }

  async function run(action: () => Promise<void>) {
    setError("");
    setErrorField("");
    setInfo("");
    setBusy(true);
    try {
      await action();
    } catch (problem) {
      setError(
        problem instanceof TypeError
          ? "אין חיבור כרגע. אפשר לנסות שוב."
          : (problem as Error).message
      );
      if (step === "code") {
        // A dropped connection is not a mistake in the code.
        if (!(problem instanceof TypeError)) setErrorField("code");
        focusCode();
      }
    } finally {
      setBusy(false);
    }
  }

  function changeEmail() {
    setStep("email");
    setError("");
    setErrorField("");
    setInfo("");
  }

  function detailsProblem() {
    if (fullName.trim().length < 2) return { field: "name" as const, message: "נא למלא שם מלא" };
    const passwordProblem = passwordIssue(password);
    if (passwordProblem) return { field: "password" as const, message: passwordProblem };
    return null;
  }

  async function sendCode(event?: FormEvent) {
    event?.preventDefault();
    const problem = emailIssue(email);
    if (problem) {
      fieldError("email", problem);
      return;
    }
    await run(async () => {
      await post("/api/auth/code/send", { email: email.trim() });
      if (step !== "email") {
        setInfo("נשלח קוד חדש. רק הקוד האחרון תקף.");
        focusCode();
      }
      setCode("");
      setWait(30);
      setStep("code");
    });
  }

  async function verifyCode(event: FormEvent) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      fieldError("code", "יש להקליד את 6 הספרות מהמייל.");
      return;
    }
    await run(async () => {
      const data = await post("/api/auth/code/verify", { email: email.trim(), code });
      if (data.status === "signed-in") {
        window.location.assign(target);
        return;
      }
      setStep("details");
    });
  }

  function reviewDetails(event: FormEvent) {
    event.preventDefault();
    setError("");
    setErrorField("");
    setLegalError("");
    setSignatureError("");
    const problem = detailsProblem();
    if (problem) {
      fieldError(problem.field, problem.message);
      return;
    }
    if (!approved) {
      setLegalError("כדי להמשיך צריך לאשר את התנאים.");
      document.getElementById(`${id}-legal`)?.focus();
      return;
    }
    if (!signature) {
      setSignatureError("נא לחתום לפני ההמשך.");
      document.getElementById(`${id}-legal-signature`)?.focus();
      return;
    }
    setStep("summary");
  }

  async function createAccount() {
    const problem = detailsProblem();
    if (problem || !approved || !signature) {
      setStep("details");
      return;
    }
    await run(async () => {
      await post("/api/auth/code/complete", {
        email: email.trim(),
        code,
        fullName: fullName.trim(),
        password,
        acceptedLegal: true,
        marketingOptIn,
        signatureDataUrl: signature,
      });
      window.location.assign(target);
    });
  }

  const title =
    step === "email"
      ? "מה האימייל שלך?"
      : step === "code"
        ? "הקוד מהמייל"
        : step === "details"
          ? "פתיחת החשבון"
          : "סיכום ההרשמה";
  const loginHref = `/login?next=${encodeURIComponent(target)}`;
  const finishLabel = planName ? "המשך לתשלום" : "פתיחת החשבון";

  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-5 py-8">
      <div className="w-full rounded-[2rem] border border-white/80 bg-white/85 p-8 shadow-2xl shadow-violet-900/10 backdrop-blur">
        {planName ? (
          <p className="mb-4 rounded-xl bg-violet-50 px-4 py-2.5 text-center text-sm font-semibold text-violet-950">
            מסלול {planName}, {planPrice} לחודש
          </p>
        ) : null}
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-center text-2xl font-extrabold text-slate-900 outline-none"
        >
          {title}
        </h1>

        {step === "email" ? (
          <form onSubmit={sendCode} noValidate className="mt-6 space-y-4">
            <p className="text-center text-sm leading-6 text-slate-700">
              אנחנו נשלח אליו קוד קצר. זה מתאים גם לחשבון חדש וגם לחשבון קיים.
            </p>
            <div>
              <label htmlFor={`${id}-email`} className="mb-1.5 block text-sm font-semibold text-slate-800">
                אימייל <span aria-hidden="true">*</span>
              </label>
              <input
                id={`${id}-email`}
                type="email"
                dir="ltr"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={errorField === "email"}
                aria-describedby={errorField === "email" ? `${id}-error` : undefined}
                className={inputCls}
              />
            </div>
            <button type="submit" disabled={busy} className={buttonCls}>
              {busy ? "שליחה…" : "שליחת קוד"}
            </button>
          </form>
        ) : null}

        {step === "code" ? (
          <form onSubmit={verifyCode} noValidate className="mt-6 space-y-4">
            <p className="text-center text-sm leading-6 text-slate-700">
              שלחנו קוד בן 6 ספרות לכתובת{" "}
              <span dir="ltr" className="font-semibold text-slate-900">
                {email.trim()}
              </span>
              . אם הוא לא הגיע תוך דקה, כדאי לבדוק בספאם.
            </p>
            <div>
              <label htmlFor={`${id}-code`} className="mb-1.5 block text-sm font-semibold text-slate-800">
                קוד אימות <span aria-hidden="true">*</span>
              </label>
              <input
                id={`${id}-code`}
                dir="ltr"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                aria-invalid={errorField === "code"}
                aria-describedby={errorField === "code" ? `${id}-error` : undefined}
                className={`${inputCls} text-center text-2xl font-bold tracking-[0.5em]`}
              />
            </div>
            <button type="submit" disabled={busy} className={buttonCls}>
              {busy ? "בדיקה…" : "המשך"}
            </button>
            <div className="flex justify-between gap-3 text-sm">
              <button
                type="button"
                onClick={() => sendCode()}
                disabled={busy || wait > 0}
                className={`${linkCls} disabled:text-slate-500 disabled:no-underline`}
              >
                {wait === 1
                  ? "קוד חדש בעוד שנייה"
                  : wait > 0
                    ? `קוד חדש בעוד ${wait} שניות`
                    : "שליחת קוד חדש"}
              </button>
              <button type="button" onClick={changeEmail} className={linkCls}>
                החלפת אימייל
              </button>
            </div>
          </form>
        ) : null}

        {step === "details" ? (
          <form onSubmit={reviewDetails} noValidate className="mt-6 space-y-4">
            <p className="text-center text-sm leading-6 text-slate-700">
              האימייל אומת:{" "}
              <span dir="ltr" className="font-semibold text-slate-900">
                {email.trim()}
              </span>
            </p>
            {/* For password managers, so they save the email with the password. */}
            <input
              type="text"
              name="username"
              autoComplete="username"
              value={email.trim()}
              readOnly
              tabIndex={-1}
              aria-hidden="true"
              className="sr-only"
            />
            <div>
              <label htmlFor={`${id}-name`} className="mb-1.5 block text-sm font-semibold text-slate-800">
                שם מלא <span aria-hidden="true">*</span>
              </label>
              <input
                id={`${id}-name`}
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                aria-invalid={errorField === "name"}
                aria-describedby={errorField === "name" ? `${id}-error` : undefined}
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor={`${id}-password`} className="mb-1.5 block text-sm font-semibold text-slate-800">
                סיסמה <span aria-hidden="true">*</span>
              </label>
              <div className="relative">
                <input
                  id={`${id}-password`}
                  type={show ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={PASSWORD_MIN_LENGTH}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={errorField === "password"}
                  aria-describedby={
                    errorField === "password" ? `${id}-password-hint ${id}-error` : `${id}-password-hint`
                  }
                  className={`${inputCls} pl-16`}
                />
                <button
                  type="button"
                  onClick={() => setShow((value) => !value)}
                  className="absolute inset-y-0 left-0 px-4 text-sm font-semibold text-violet-800"
                >
                  {show ? "הסתרה" : "הצגה"}
                  <span className="sr-only"> של הסיסמה</span>
                </button>
              </div>
              <p id={`${id}-password-hint`} className="mt-1.5 text-sm text-slate-600">
                {PASSWORD_HINT}
              </p>
            </div>
            <LegalCheckbox
              id={`${id}-legal`}
              checked={approved}
              onChange={(checked) => {
                setApproved(checked);
                if (checked) setLegalError("");
              }}
              error={legalError}
              withRefunds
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
                id={`${id}-marketing`}
                type="checkbox"
                checked={marketingOptIn}
                onChange={(e) => setMarketingOptIn(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-400 accent-violet-700"
              />
              <label htmlFor={`${id}-marketing`} className="text-sm leading-6 text-slate-700">
                אפשר לשלוח לאימייל עדכונים, הטבות ודיוור שיווקי. אין חובה לאשר, ואפשר לבטל בכל עת.
              </label>
            </div>
            <button type="submit" disabled={busy} className={buttonCls}>
              המשך לסיכום
            </button>
            {/* The way back when the code expired while the form was filled. */}
            <div className="flex justify-between gap-3 text-sm">
              <button
                type="button"
                onClick={() => sendCode()}
                disabled={busy || wait > 0}
                className={`${linkCls} disabled:text-slate-500 disabled:no-underline`}
              >
                שליחת קוד חדש
              </button>
              <button type="button" onClick={changeEmail} className={linkCls}>
                החלפת אימייל
              </button>
            </div>
          </form>
        ) : null}

        {step === "summary" ? (
          <div className="mt-6 space-y-4">
            <p className="text-center text-sm leading-6 text-slate-700">
              אפשר לבדוק את הפרטים. אם משהו לא נכון, אפשר לחזור ולתקן.
            </p>
            <dl className="space-y-2 rounded-2xl bg-violet-50 px-5 py-4 text-slate-800">
              {planName ? (
                <>
                  <div className="flex justify-between gap-3">
                    <dt className="font-semibold">מסלול</dt>
                    <dd>{planName}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="font-semibold">מחיר</dt>
                    <dd>{planPrice} לחודש</dd>
                  </div>
                </>
              ) : null}
              <div className="flex flex-wrap justify-between gap-x-3">
                <dt className="font-semibold">אימייל</dt>
                <dd dir="ltr" className="break-all">
                  {email.trim()}
                </dd>
              </div>
              <div className="flex flex-wrap justify-between gap-x-3">
                <dt className="font-semibold">שם מלא</dt>
                <dd>{fullName.trim()}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="font-semibold">סיסמה</dt>
                <dd>נבחרה</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="font-semibold">תנאים</dt>
                <dd>אושרו</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="font-semibold">דיוור שיווקי</dt>
                <dd>{marketingOptIn ? "אושר" : "לא אושר"}</dd>
              </div>
            </dl>
            {signature ? (
              <div>
                <p className="mb-1.5 text-sm font-semibold text-slate-800">חתימה</p>
                {/* The drawing stays in this browser until the account is opened. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={signature}
                  alt="החתימה שנמסרה בטופס"
                  className="h-24 w-full rounded-xl border border-slate-200 bg-white object-contain"
                />
              </div>
            ) : null}
            <button type="button" onClick={() => createAccount()} disabled={busy} className={buttonCls}>
              {busy ? "רגע…" : finishLabel}
            </button>
            <div className="flex justify-between gap-3 text-sm">
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setStep("details");
                }}
                disabled={busy}
                className={linkCls}
              >
                חזרה לפרטים
              </button>
              <button type="button" onClick={changeEmail} className={linkCls}>
                החלפת אימייל
              </button>
            </div>
          </div>
        ) : null}

        {error ? (
          <p id={`${id}-error`} role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800">
            {error}
          </p>
        ) : null}
        {/* Always on the page, so a screen reader hears what changes inside it. */}
        <div role="status">
          {busy ? <p className="sr-only">רגע…</p> : null}
          {info ? (
            <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800">
              {info}
            </p>
          ) : null}
        </div>

        {step === "email" ? (
          <p className="mt-6 text-center text-sm text-slate-700">
            יש כבר סיסמה?{" "}
            <Link href={loginHref} className={linkCls}>
              התחברות עם סיסמה
            </Link>
          </p>
        ) : null}
      </div>
    </div>
  );
}
