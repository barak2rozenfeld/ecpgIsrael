"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Logo from "@/components/Logo";
import Navbar from "@/components/Navbar";
import ReportDocument from "@/components/ReportDocument";
import ReportPlanTools, {
  type PlanFeatures,
  type SavedReport,
} from "@/components/ReportPlanTools";
import {
  REPORT_ROWS,
  emptyReportForm,
  reportFileName,
  reportToForm,
  type ReportForm,
} from "@/lib/report-form";
import { buildReportPdf } from "@/lib/report-pdf";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";

/* Fallback shared credentials — used only when Supabase is not configured. */
const AUTH_USER = "Hila";
const AUTH_PASS = "123456";
const AUTH_KEY = "retzef-auth";

const rows = REPORT_ROWS;
type FormState = ReportForm;

function emptyForm(): FormState {
  return emptyReportForm();
}

export default function ReportPage() {
  return (
    <Suspense
      fallback={
        <>
          <Background />
          <p role="status" className="mx-auto max-w-md px-5 py-20 text-center text-sm text-slate-700">
            טעינת אזור הדוח…
          </p>
          <Footer />
        </>
      }
    >
      <ReportPageInner />
    </Suspense>
  );
}

function ReportPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const openReportId = searchParams.get("id");
  const copyFromId = searchParams.get("from");
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      if (isSupabaseConfigured) {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!cancelled) {
          setAuthed(Boolean(user));
          setChecking(false);
        }
        return;
      }

      try {
        if (sessionStorage.getItem(AUTH_KEY) === "1") setAuthed(true);
      } catch {
        /* ignore */
      }
      if (!cancelled) setChecking(false);
    }

    check();
    return () => {
      cancelled = true;
    };
  }, []);

  function login() {
    try {
      sessionStorage.setItem(AUTH_KEY, "1");
    } catch {
      /* ignore */
    }
    setAuthed(true);
  }

  async function logout() {
    if (isSupabaseConfigured) {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
      return;
    }
    try {
      sessionStorage.removeItem(AUTH_KEY);
    } catch {
      /* ignore */
    }
    setAuthed(false);
  }

  return (
    <>
      <Background />
      {isSupabaseConfigured ? (
        <Navbar />
      ) : (
        <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link href="/" aria-label="דוח הדרכה, דף הבית">
            <Logo />
          </Link>
          {authed && (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/home"
                className="rounded-full border border-violet-200 bg-white/70 px-4 py-2 text-sm font-semibold text-violet-800 transition-colors hover:bg-violet-50"
              >
                האזור שלי
              </Link>
              <button
                type="button"
                onClick={logout}
                className="rounded-full border border-violet-200 bg-white/70 px-4 py-2 text-sm font-semibold text-violet-800 transition-colors hover:bg-violet-50"
              >
                יציאה
              </button>
            </div>
          )}
        </header>
      )}

      <main id="main" tabIndex={-1} className="flex-1">
        {checking ? (
          <p role="status" className="mx-auto max-w-md px-5 py-20 text-center text-sm text-slate-700">
            טעינת אזור הדוח…
          </p>
        ) : authed ? (
          <ReportForm openReportId={openReportId} copyFromId={copyFromId} />
        ) : isSupabaseConfigured ? (
          <RedirectToLogin />
        ) : (
          <LoginCard onSuccess={login} />
        )}
      </main>
      <Footer />
    </>
  );
}

function RedirectToLogin() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/login");
  }, [router]);
  return (
    <p role="status" className="mx-auto max-w-md px-5 py-20 text-center text-sm text-slate-700">
      מעבר להתחברות…
    </p>
  );
}

function LoginCard({ onSuccess }: { onSuccess: () => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (username.trim() === AUTH_USER && password === AUTH_PASS) {
      setError("");
      onSuccess();
    } else {
      setError("שם משתמש או סיסמה שגויים");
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
              <rect x="4" y="10" width="16" height="11" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
          </span>
          <h1 className="mt-5 text-2xl font-extrabold text-slate-900">
            יצירת דוח הדרכה
          </h1>
          <p className="mt-2 text-sm text-slate-700">
            האזור מוגן. נא להזין פרטי התחברות
          </p>
        </div>

        <form onSubmit={submit} className="mt-7 space-y-4">
          <div>
            <label htmlFor="report-username" className="mb-1.5 block text-sm font-semibold text-slate-800">
              שם משתמש <span aria-hidden="true">*</span>
              <span className="sr-only"> (חובה)</span>
            </label>
            <input
              id="report-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition-colors focus:border-violet-700 focus:ring-4 focus:ring-violet-200"
              placeholder="שם משתמש"
              autoComplete="username"
              required
              aria-required="true"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "report-login-error" : undefined}
            />
          </div>
          <div>
            <label htmlFor="report-password" className="mb-1.5 block text-sm font-semibold text-slate-800">
              סיסמה <span aria-hidden="true">*</span>
              <span className="sr-only"> (חובה)</span>
            </label>
            <div className="relative">
              <input
                id="report-password"
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 pl-11 text-slate-900 outline-none transition-colors focus:border-violet-700 focus:ring-4 focus:ring-violet-200"
                placeholder="סיסמה"
                autoComplete="current-password"
                required
                aria-required="true"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "report-login-error" : undefined}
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

          {error && (
            <p id="report-login-error" role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-xl gradient-bg px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-violet-500/30 transition-transform hover:scale-[1.02]"
          >
            כניסה
          </button>
          <p className="text-center text-xs text-slate-600">
            האזור מיועד למדריכות ולמדריכים חינוכיים
          </p>
        </form>
      </div>
    </div>
  );
}

function ReportForm({
  openReportId,
  copyFromId,
}: {
  openReportId: string | null;
  copyFromId: string | null;
}) {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [shareNote, setShareNote] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [features, setFeatures] = useState<PlanFeatures | null>(null);
  const [reports, setReports] = useState<SavedReport[]>([]);
  const [currentReportId, setCurrentReportId] = useState<string | null>(null);
  const [brandLogo, setBrandLogo] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(!isSupabaseConfigured);
  const [sourceError, setSourceError] = useState("");
  const [startStep, setStartStep] = useState<"ask" | "pick" | "form">("form");
  const isNewReport = !openReportId && !copyFromId;
  const backHref = openReportId
    ? `/history/${encodeURIComponent(openReportId)}`
    : copyFromId
      ? `/history/${encodeURIComponent(copyFromId)}`
      : "/home";
  const backLabel = openReportId || copyFromId ? "חזרה לדוח" : "חזרה לאזור שלי";
  const reportRef = useRef<HTMLDivElement>(null);
  const formRef = useRef(form);
  const currentReportIdRef = useRef(currentReportId);
  const saveTimer = useRef<number | null>(null);
  formRef.current = form;
  currentReportIdRef.current = currentReportId;

  useEffect(() => {
    setForm((f) =>
      f.reportDate
        ? f
        : { ...f, reportDate: new Date().toLocaleDateString("he-IL") }
    );
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;

    async function loadPlan() {
      const planRes = await fetch("/api/account/plan");
      if (!planRes.ok) {
        if (!cancelled) setHydrated(true);
        return;
      }
      const plan = (await planRes.json()) as PlanFeatures;
      if (cancelled) return;
      setFeatures(plan);
      setBrandLogo(plan.brandLogo);
      if (!plan.canSaveHistory) {
        setHydrated(true);
        return;
      }
      const reportsRes = await fetch("/api/reports");
      const loaded = reportsRes.ok
        ? (((await reportsRes.json()) as { reports?: SavedReport[] }).reports ?? [])
        : [];
      if (cancelled) return;
      setReports(loaded);
      const sourceId = openReportId || copyFromId;
      if (!sourceId) {
        if (!cancelled) {
          const hasExistingKindergarten = loaded.some((report) =>
            report.kindergarten_name.trim()
          );
          setStartStep(hasExistingKindergarten ? "ask" : "form");
          setHydrated(true);
        }
        return;
      }
      const oneRes = await fetch(`/api/reports/${sourceId}`);
      if (!oneRes.ok) {
        if (!cancelled) {
          setSourceError("לא ניתן לטעון את הדוח הקודם.");
          setHydrated(true);
        }
        return;
      }
      const oneJson = (await oneRes.json()) as { report?: SavedReport };
      if (!cancelled && oneJson.report) {
        applyReport(oneJson.report, Boolean(copyFromId) && !openReportId);
      } else if (!cancelled) {
        setSourceError("לא ניתן לטעון את הדוח הקודם.");
      }
      if (!cancelled) setHydrated(true);
    }

    loadPlan().catch(() => {
      /* keep the form usable even if history fails to load */
      if (!cancelled) setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, [openReportId, copyFromId]);

  function set(name: string, value: string) {
    setForm((f) => ({ ...f, [name]: value }));
  }

  function applyReport(report: SavedReport, asCopy = false) {
    const next = reportToForm(report);
    if (asCopy) next.reportDate = new Date().toLocaleDateString("he-IL");
    setForm(next);
    setCurrentReportId(asCopy ? null : report.id);
  }

  const existingKindergartens = (() => {
    const seen = new Map<string, SavedReport>();
    for (const report of reports) {
      const name = report.kindergarten_name.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      if (!seen.has(key)) seen.set(key, report);
    }
    return [...seen.values()];
  })();

  function startNewKindergarten() {
    setForm({
      ...emptyForm(),
      reportDate: new Date().toLocaleDateString("he-IL"),
    });
    setCurrentReportId(null);
    setStartStep("form");
  }

  function startExistingKindergarten(report: SavedReport) {
    applyReport(report, true);
    setStartStep("form");
  }

  async function refreshReports() {
    const reportsRes = await fetch("/api/reports");
    if (!reportsRes.ok) return;
    const json = (await reportsRes.json()) as { reports?: SavedReport[] };
    setReports(json.reports ?? []);
  }

  async function saveReport() {
    if (!features?.canSaveHistory) return;
    const data = formRef.current;
    if (!data.kindergartenName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: currentReportIdRef.current, data }),
      });
      const json = (await res.json()) as { id?: string; error?: string };
      if (!res.ok) throw new Error(json.error || "שמירת הדוח נכשלה");
      if (json.id) {
        currentReportIdRef.current = json.id;
        setCurrentReportId(json.id);
      }
      setSaved(true);
      await refreshReports();
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (!features?.canSaveHistory || !hydrated) return;
    if (!form.kindergartenName.trim()) return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveReport().catch((error: Error) => {
        setFormError(error.message || "שמירת הדוח נכשלה");
      });
    }, 1200);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
    // saveReport uses refs so the latest form is stored.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, features?.canSaveHistory, hydrated]);

  function fileName() {
    return reportFileName(form);
  }

  async function buildPdf() {
    const node = reportRef.current;
    if (!node) throw new Error("report node missing");
    return buildReportPdf(node);
  }

  function missingRequired(needInstructor: boolean) {
    if (!form.kindergartenName.trim() || (needInstructor && !form.instructorName.trim())) {
      setFormError(
        needInstructor
          ? "נא למלא לפחות את שם המעון ושם המדריכה או המדריך"
          : "נא למלא את שם המעון"
      );
      return true;
    }
    setFormError("");
    return false;
  }

  async function handleDownload() {
    if (missingRequired(true)) return;
    setBusy(true);
    try {
      if (features?.canSaveHistory) await saveReport();
      const pdf = await buildPdf();
      pdf.save(fileName());
      if (!features?.canSaveHistory) setSaved(true);
    } catch (e) {
      setFormError("אירעה שגיאה ביצירת ה‑PDF: " + (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    if (missingRequired(false)) return;
    setBusy(true);
    setShareNote("");
    try {
      if (features?.canSaveHistory) await saveReport();
      const pdf = await buildPdf();
      const name = fileName();
      const text = `שלום,\nמצ"ב דו"ח למעון ${form.kindergartenName}.\n\nבברכה ובתודה מראש`;
      const blob = pdf.output("blob");
      const file = new File([blob], name, { type: "application/pdf" });

      const nav = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean;
      };
      if (nav.share && nav.canShare && nav.canShare({ files: [file] })) {
        try {
          await nav.share({ files: [file], title: form.kindergartenName });
          return;
        } catch {
          /* user cancelled — fall through to download */
        }
      }
      pdf.save(name);
      setShareNote(
        "קובץ ה־PDF ירד למחשב. נפתחה הודעת וואטסאפ, ואפשר לצרף אליה את הקובץ."
      );
      window.open(
        `${"https://wa.me/"}?text=${encodeURIComponent(text)}`,
        "_blank"
      );
    } catch (e) {
      setFormError("אירעה שגיאה בשיתוף: " + (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-5xl px-5 pb-24">
        <p className="mb-4">
          <Link
            href={backHref}
            className="inline-flex rounded-full border border-violet-200 bg-white/80 px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50"
          >
            {backLabel}
          </Link>
        </p>
        <p role="status" className="rounded-[2rem] border border-white/80 bg-white/85 px-6 py-16 text-center text-sm text-slate-700">
          {openReportId || copyFromId ? "טעינת הדוח הקודם" : "טעינה"}
        </p>
      </div>
    );
  }

  if (isNewReport && startStep !== "form") {
    return (
      <div className="mx-auto max-w-5xl px-5 pb-24">
        <p className="mb-4">
          <Link
            href={backHref}
            className="inline-flex rounded-full border border-violet-200 bg-white/80 px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50"
          >
            {backLabel}
          </Link>
        </p>
        <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-2xl shadow-violet-900/10 backdrop-blur sm:p-8">
          {startStep === "ask" ? (
            <>
              <h1 className="text-2xl font-extrabold text-slate-900">דוח חדש</h1>
              <p className="mt-2 text-sm text-slate-700">
                אפשר לבחור מעון שכבר יש עליו דוח, או להתחיל מעון חדש.
              </p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setStartStep("pick")}
                  className="rounded-2xl border border-violet-200 bg-violet-50 px-5 py-6 text-right hover:bg-violet-100"
                >
                  <span className="block text-lg font-extrabold text-slate-900">מעון קיים</span>
                  <span className="mt-2 block text-sm text-slate-700">
                    בחירת מעון מתוך הדוחות שכבר נשמרו.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={startNewKindergarten}
                  className="rounded-2xl border border-violet-200 bg-white px-5 py-6 text-right hover:bg-violet-50"
                >
                  <span className="block text-lg font-extrabold text-slate-900">מעון חדש</span>
                  <span className="mt-2 block text-sm text-slate-700">
                    פתיחת טופס ריק למעון שעדיין אין עליו דוח.
                  </span>
                </button>
              </div>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-extrabold text-slate-900">בחירת מעון קיים</h1>
              <p className="mt-2 text-sm text-slate-700">
                הטופס ייפתח עם הפרטים מהביקור האחרון במעון, ואפשר לערוך את מה שהשתנה.
              </p>
              <ul className="mt-6 space-y-2">
                {existingKindergartens.map((report) => (
                  <li key={report.id}>
                    <button
                      type="button"
                      onClick={() => startExistingKindergarten(report)}
                      className="flex w-full items-center justify-between rounded-xl bg-white px-4 py-3 text-right ring-1 ring-slate-200 hover:bg-violet-50"
                    >
                      <span className="text-sm font-semibold text-slate-900">
                        {report.kindergarten_name}
                      </span>
                      <span className="text-sm text-slate-600">
                        {report.report_date || "בלי תאריך"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => setStartStep("ask")}
                className="mt-5 text-sm font-semibold text-violet-800 underline-offset-2 hover:underline"
              >
                חזרה לבחירה
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-5 pb-24">
      <p className="mb-4">
        <Link
          href={backHref}
          className="inline-flex rounded-full border border-violet-200 bg-white/80 px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50"
        >
          {backLabel}
        </Link>
      </p>
      <div className="rounded-[2rem] border border-white/80 bg-white/85 p-6 shadow-2xl shadow-violet-900/10 backdrop-blur sm:p-8">
        <h1 className="text-2xl font-extrabold text-slate-900">
          דוח הדרכה במעון
        </h1>
        <p className="mt-1 text-sm text-slate-700">
          אפשר למלא את הפרטים ואת טבלת ההדרכה, ואז להפיק PDF או לשתף בוואטסאפ.
          שדות המסומנים בכוכבית הם חובה להפקת הדוח.
        </p>
        {openReportId && currentReportId === openReportId ? (
          <p className="mt-4 rounded-xl bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-950">
            נפתח דוח שמור לעריכה. השינויים נשמרים אוטומטית, ואחר כך אפשר להוריד PDF או להדפיס.
          </p>
        ) : null}
        {copyFromId && !openReportId ? (
          <p className="mt-4 rounded-xl bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-950">
            הטופס מולא לפי הדוח הקודם, כולל הפרטים, שמות הצוות וההערות לביקור הבא. אפשר לערוך את מה שהשתנה, וההעתק נשמר כדוח חדש.
          </p>
        ) : null}
        {sourceError ? (
          <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            {sourceError}
          </p>
        ) : null}
        {features?.canSaveHistory ? (
          <p className="mt-4 text-sm text-slate-700">
            במסלול הזה הדוח נשמר אוטומטית באתר. אחרי השמירה אפשר להוריד PDF או להדפיס.
          </p>
        ) : null}
        {features ? (
          <div className="mt-5">
            <ReportPlanTools
              features={features}
              reports={reports}
              brandLogo={brandLogo}
              kindergartenName={form.kindergartenName}
              currentReportId={currentReportId}
              onContinueLastVisit={() => {
                if (reports[0]) applyReport(reports[0], true);
              }}
            />
          </div>
        ) : null}
        {formError && (
          <p id="report-form-error" role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            {formError}
          </p>
        )}
        {shareNote ? (
          <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
            {shareNote}
          </p>
        ) : null}

        {/* Top details */}
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="שם המעון" required>
            <input
              value={form.kindergartenName}
              onChange={(e) => set("kindergartenName", e.target.value)}
              className={inputCls}
              placeholder="לדוגמה: מעון הדקל"
              required
              aria-required="true"
              aria-invalid={Boolean(formError) && !form.kindergartenName.trim()}
              aria-describedby={formError ? "report-form-error" : undefined}
            />
          </Field>
          <Field label="סמל מעון">
            <input
              value={form.kindergartenSymbol}
              onChange={(e) => set("kindergartenSymbol", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="רשות">
            <input
              value={form.authority}
              onChange={(e) => set("authority", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="תאריך" hint="יום/חודש/שנה">
            <input
              value={form.reportDate}
              onChange={(e) => set("reportDate", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="שם המדריכה או המדריך" required>
            <input
              value={form.instructorName}
              onChange={(e) => set("instructorName", e.target.value)}
              className={inputCls}
              placeholder="שם מלא"
              autoComplete="name"
              required
              aria-required="true"
              aria-invalid={Boolean(formError) && !form.instructorName.trim()}
              aria-describedby={formError ? "report-form-error" : undefined}
            />
          </Field>
        </div>

        {/* Table rows */}
        <div className="mt-9 space-y-5">
          {rows.map((r) => (
            <div
              key={r.key}
              className="rounded-2xl border border-slate-100 p-5"
              style={{ background: r.bg }}
            >
              <div className="flex flex-col gap-3">
                <h3 className="text-lg font-bold" style={{ color: r.color }}>
                  {r.label}
                </h3>
                {r.staff && (
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold text-slate-800">
                      שמות הצוות, {r.label}
                    </span>
                    <textarea
                      value={form[`${r.key}Staff`] ?? ""}
                      onChange={(e) => set(`${r.key}Staff`, e.target.value)}
                      rows={2}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-violet-700 focus:ring-4 focus:ring-violet-200"
                      placeholder="אפשר לכתוב את שמות הצוות"
                    />
                  </label>
                )}
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <RowCell
                  label="הדרכה תוך כדי עבודה"
                  value={form[`${r.key}DuringWork`] ?? ""}
                  onChange={(v) => set(`${r.key}DuringWork`, v)}
                />
                <RowCell
                  label="הדרכה רפלקטיבית"
                  value={form[`${r.key}Reflective`] ?? ""}
                  onChange={(v) => set(`${r.key}Reflective`, v)}
                />
                <RowCell
                  label="משימות אופרטיביות"
                  value={form[`${r.key}Operational`] ?? ""}
                  onChange={(v) => set(`${r.key}Operational`, v)}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Notes */}
        <div className="mt-6">
          <Field label="הערות / דגשים לביקור הבא">
            <textarea
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              rows={4}
              className={inputCls}
              placeholder="אפשר להוסיף הערות חופשיות"
            />
          </Field>
        </div>

        {/* Actions */}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={handleShare}
            disabled={busy}
            className="flex-1 rounded-xl bg-emerald-800 px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-800/30 transition-transform hover:scale-[1.02] disabled:opacity-60"
          >
            {busy ? "הכנה…" : "שיתוף בוואטסאפ"}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={busy}
            className="flex-1 rounded-xl gradient-bg px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-violet-500/30 transition-transform hover:scale-[1.02] disabled:opacity-60"
          >
            {busy ? "הכנה…" : "הורדת PDF"}
          </button>
          <button
            type="button"
            onClick={async () => {
              if (missingRequired(true)) return;
              setBusy(true);
              try {
                if (features?.canSaveHistory) await saveReport();
                window.print();
              } catch (e) {
                setFormError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
            disabled={busy}
            className="flex-1 rounded-xl border border-violet-300 bg-white px-5 py-3.5 text-base font-bold text-violet-800 transition-colors hover:bg-violet-50 disabled:opacity-60"
          >
            הדפסה
          </button>
        </div>
        <button
          type="button"
          onClick={() => setShowPreview((v) => !v)}
          aria-expanded={showPreview}
          aria-controls="report-text-preview"
          className="mt-3 w-full rounded-xl border border-violet-300 bg-white px-5 py-3 text-base font-bold text-violet-800 transition-colors hover:bg-violet-50"
        >
          {showPreview ? "הסתרת תצוגת טקסט" : "תצוגת טקסט להדפסה"}
        </button>
        <p className="mt-2 text-sm text-slate-600">
          קובץ ה־PDF מופק כתמונה. תצוגת הטקסט מאפשרת לקרוא ולהדפיס את הדוח בלי תלות בקובץ המעוצב.
        </p>
        {busy && (
          <p role="status" className="mt-4 text-center text-sm font-semibold text-slate-700">
            מכינים את הדוח…
          </p>
        )}
        {features?.canSaveHistory ? (
          <p role="status" className="mt-4 text-center text-sm font-semibold text-slate-700">
            {saving
              ? "שמירה"
              : saved
                ? "הדוח נשמר באתר, ואפשר לחזור אליו בעמוד הדוחות שלי"
                : "אחרי מילוי שם המעון הדוח נשמר אוטומטית באתר"}
          </p>
        ) : saved ? (
          <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-center text-sm font-semibold text-emerald-800">
            הדוח הופק והורד בהצלחה
          </p>
        ) : null}
        <p className="mt-8">
          <Link
            href={backHref}
            className="text-sm font-semibold text-violet-800 underline-offset-2 hover:underline"
          >
            {backLabel}
          </Link>
        </p>
      </div>

      {showPreview && (
        <section
          id="report-text-preview"
          className="mt-6 overflow-x-auto rounded-[2rem] border border-slate-200 bg-white p-4 shadow-lg"
          aria-label="תצוגת טקסט של דוח ההדרכה"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">תצוגת טקסט של הדוח</h2>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-full border border-violet-300 px-4 py-2 text-sm font-bold text-violet-800 hover:bg-violet-50"
            >
              הדפסה
            </button>
          </div>
          <ReportDocument form={form} brandLogo={brandLogo} />
        </section>
      )}

      <div id="report-print-root" className="hidden print:block">
        <ReportDocument form={form} brandLogo={brandLogo} />
      </div>

      {/* Off-screen printable document used to generate the PDF image */}
      <div
        aria-hidden
        style={{
          position: "fixed",
          top: 0,
          right: "-10000px",
          pointerEvents: "none",
        }}
      >
        <ReportDocument ref={reportRef} form={form} brandLogo={brandLogo} />
      </div>
    </div>
  );
}

const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition-colors focus:border-violet-700 focus:ring-4 focus:ring-violet-200";

function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-slate-800">
        {label} {required && <span aria-hidden="true" className="text-rose-700">*</span>}
        {required && <span className="sr-only"> (חובה)</span>}
      </span>
      {hint && <span className="mb-1.5 block text-xs text-slate-600">{hint}</span>}
      {children}
    </label>
  );
}

function RowCell({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-slate-700">
        {label}
      </span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-violet-700 focus:ring-4 focus:ring-violet-200"
      />
    </label>
  );
}

