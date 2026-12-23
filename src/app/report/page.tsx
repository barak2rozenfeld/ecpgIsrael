"use client";

import { Suspense, forwardRef, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Background from "@/components/Background";
import Footer from "@/components/Footer";
import Logo from "@/components/Logo";
import Navbar from "@/components/Navbar";
import ReportPlanTools, {
  type PlanFeatures,
  type SavedReport,
} from "@/components/ReportPlanTools";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";

/* Fallback shared credentials — used only when Supabase is not configured. */
const AUTH_USER = "Hila";
const AUTH_PASS = "123456";
const AUTH_KEY = "retzef-auth";

type Row = {
  key: string;
  label: string;
  color: string;
  bg: string;
  staff: boolean;
};

const rows: Row[] = [
  { key: "manager", label: "מנהלת", color: "#6d28d9", bg: "#f3e8ff", staff: false },
  { key: "infants", label: "תינוקות", color: "#1e40af", bg: "#dbeafe", staff: true },
  { key: "toddlers", label: "פעוטות", color: "#065f46", bg: "#d1fae5", staff: true },
  { key: "olders", label: "בוגרים", color: "#92400e", bg: "#fef3c7", staff: true },
  { key: "mixed", label: "מעורבת", color: "#9d174d", bg: "#fce7f3", staff: true },
];

const COLS = ["DuringWork", "Reflective", "Operational"] as const;

type FormState = Record<string, string>;

function emptyForm(): FormState {
  const f: FormState = {
    kindergartenName: "",
    kindergartenSymbol: "",
    authority: "",
    reportDate: "",
    instructorName: "",
    notes: "",
  };
  for (const r of rows) {
    if (r.staff) f[`${r.key}Staff`] = "";
    for (const c of COLS) f[`${r.key}${c}`] = "";
  }
  return f;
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
          <ReportForm openReportId={openReportId} />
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

function ReportForm({ openReportId }: { openReportId: string | null }) {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState("");
  const [shareNote, setShareNote] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [features, setFeatures] = useState<PlanFeatures | null>(null);
  const [reports, setReports] = useState<SavedReport[]>([]);
  const [currentReportId, setCurrentReportId] = useState<string | null>(null);
  const [brandLogo, setBrandLogo] = useState<string | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);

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
      if (!planRes.ok) return;
      const plan = (await planRes.json()) as PlanFeatures;
      if (cancelled) return;
      setFeatures(plan);
      setBrandLogo(plan.brandLogo);
      if (!plan.canSaveHistory) return;
      const reportsRes = await fetch("/api/reports");
      if (!reportsRes.ok) return;
      const json = (await reportsRes.json()) as { reports?: SavedReport[] };
      const loaded = json.reports ?? [];
      if (cancelled) return;
      setReports(loaded);
      if (!openReportId) return;
      const selected = loaded.find((report) => report.id === openReportId);
      if (selected) {
        applyReport(selected);
        return;
      }
      const oneRes = await fetch(`/api/reports/${openReportId}`);
      if (!oneRes.ok) return;
      const oneJson = (await oneRes.json()) as { report?: SavedReport };
      if (!cancelled && oneJson.report) applyReport(oneJson.report);
    }

    loadPlan().catch(() => {
      /* keep the form usable even if history fails to load */
    });
    return () => {
      cancelled = true;
    };
  }, [openReportId]);

  function set(name: string, value: string) {
    setForm((f) => ({ ...f, [name]: value }));
  }

  function applyReport(report: SavedReport, keepToday = false) {
    const next = { ...emptyForm(), ...report.data };
    if (keepToday) next.reportDate = new Date().toLocaleDateString("he-IL");
    setForm(next);
    setCurrentReportId(keepToday ? null : report.id);
  }

  async function refreshReports() {
    const reportsRes = await fetch("/api/reports");
    if (!reportsRes.ok) return;
    const json = (await reportsRes.json()) as { reports?: SavedReport[] };
    setReports(json.reports ?? []);
  }

  async function saveReport() {
    if (!features?.canSaveHistory) return;
    const res = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: currentReportId, data: form }),
    });
    const json = (await res.json()) as { id?: string; error?: string };
    if (!res.ok) throw new Error(json.error || "שמירת הדוח נכשלה");
    if (json.id) setCurrentReportId(json.id);
    await refreshReports();
  }

  function fileName() {
    const name = form.kindergartenName.trim() || "מעון";
    const parts = (form.reportDate || "").split(/[/.\-]/);
    let date = form.reportDate;
    if (parts.length >= 3) {
      const [d, m, y] = parts;
      date = `${d.padStart(2, "0")}-${m.padStart(2, "0")}-${
        y.length === 2 ? "20" + y : y
      }`;
    } else {
      date = (form.reportDate || "").replace(/[/.]/g, "-");
    }
    return `${name}_${date}.pdf`;
  }

  async function buildPdf() {
    const node = reportRef.current;
    if (!node) throw new Error("report node missing");
    const html2canvas = (await import("html2canvas")).default;
    const { jsPDF } = await import("jspdf");

    const canvas = await html2canvas(node, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false,
      windowWidth: 800,
    });

    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
    const imgData = canvas.toDataURL("image/jpeg", 0.98);
    const pageW = 210;
    const pageH = 297;
    const imgH = (canvas.height * pageW) / canvas.width;
    let heightLeft = imgH;
    let position = 0;
    pdf.addImage(imgData, "JPEG", 0, position, pageW, imgH, undefined, "FAST");
    heightLeft -= pageH;
    while (heightLeft > 0) {
      position -= pageH;
      pdf.addPage();
      pdf.addImage(imgData, "JPEG", 0, position, pageW, imgH, undefined, "FAST");
      heightLeft -= pageH;
    }
    return pdf;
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
      const pdf = await buildPdf();
      pdf.save(fileName());
      if (features?.canSaveHistory) await saveReport();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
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
      const pdf = await buildPdf();
      if (features?.canSaveHistory) await saveReport();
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

  return (
    <div className="mx-auto max-w-5xl px-5 pb-24">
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
            נפתח דוח שמור מההיסטוריה. אפשר לערוך אותו, להפיק PDF או לשמור שוב.
          </p>
        ) : null}
        {features ? (
          <div className="mt-5">
            <ReportPlanTools
              features={features}
              reports={reports}
              brandLogo={brandLogo}
              onOpenReport={(report) => applyReport(report)}
              onUseKindergarten={(profile) => {
                const last = reports.find((report) => report.id === profile.lastReportId);
                if (last) applyReport(last, true);
                else {
                  setForm((f) => ({
                    ...f,
                    kindergartenName: profile.name,
                    kindergartenSymbol: profile.kindergartenSymbol,
                    authority: profile.authority,
                  }));
                }
              }}
              onContinueLastVisit={() => {
                if (reports[0]) applyReport(reports[0], true);
              }}
              onDeleteReport={async (id) => {
                const res = await fetch(`/api/reports/${id}`, { method: "DELETE" });
                if (!res.ok) {
                  const json = (await res.json()) as { error?: string };
                  setFormError(json.error || "מחיקת הדוח נכשלה");
                  return;
                }
                if (currentReportId === id) setCurrentReportId(null);
                await refreshReports();
              }}
              onBrandLogo={setBrandLogo}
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
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-bold" style={{ color: r.color }}>
                  {r.label}
                </h3>
                {r.staff && (
                  <label className="block">
                    <span className="sr-only">שמות הצוות, {r.label}</span>
                    <input
                      value={form[`${r.key}Staff`] ?? ""}
                      onChange={(e) => set(`${r.key}Staff`, e.target.value)}
                      className="w-48 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 outline-none focus:border-violet-700 focus:ring-4 focus:ring-violet-200"
                      placeholder="שמות הצוות"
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
          <button
            type="button"
            onClick={async () => {
              if (missingRequired(true)) return;
              setBusy(true);
              try {
                await saveReport();
                setSaved(true);
                setTimeout(() => setSaved(false), 3000);
              } catch (e) {
                setFormError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
            disabled={busy}
            className="mt-3 w-full rounded-xl border border-violet-300 bg-white px-5 py-3 text-base font-bold text-violet-800 transition-colors hover:bg-violet-50 disabled:opacity-60"
          >
            שמירת דוח בענן
          </button>
        ) : null}
        {saved && (
          <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-center text-sm font-semibold text-emerald-800">
            {features?.canSaveHistory
              ? "הדוח נשמר, ואפשר לחזור אליו מהדוחות ההיסטוריים"
              : "הדוח הופק והורד בהצלחה"}
          </p>
        )}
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

/* ---------- Printable document (inline hex styles only) ---------- */

const ReportDocument = forwardRef<
  HTMLDivElement,
  { form: FormState; brandLogo?: string | null }
>(function ReportDocument({ form, brandLogo }, ref) {
    const td: React.CSSProperties = {
      border: "1px solid #cbd5e1",
      padding: "10px",
      whiteSpace: "pre-wrap",
      fontSize: "12px",
      color: "#1f2937",
      verticalAlign: "top",
    };
    const th: React.CSSProperties = {
      border: "1px solid #cbd5e1",
      padding: "12px",
      textAlign: "center",
      fontWeight: 700,
      color: "#ffffff",
      fontSize: "12px",
    };
    return (
      <div
        ref={ref}
        style={{
          width: "800px",
          background: "#ffffff",
          padding: "40px",
          fontFamily: "Arial, Helvetica, sans-serif",
          direction: "rtl",
          textAlign: "right",
          color: "#1f2937",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "26px" }}>
          {brandLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={brandLogo}
              alt=""
              style={{
                display: "block",
                maxHeight: "72px",
                margin: "0 auto 12px",
              }}
            />
          ) : null}
          <div
            style={{ fontSize: "28px", fontWeight: 700, color: "#6d28d9" }}
          >
            דוח הדרכה במעון
          </div>
          <div style={{ fontSize: "15px", color: "#475569", marginTop: "4px" }}>
            הופק מטופס התיעוד
          </div>
        </div>

        <div
          style={{
            marginBottom: "22px",
            fontSize: "14px",
            lineHeight: 1.8,
            background: "#f8fafc",
            padding: "20px",
            borderRadius: "8px",
            border: "1px solid #e2e8f0",
          }}
        >
          <LineItem label="שם המעון" value={form.kindergartenName} />
          <LineItem label="סמל מעון" value={form.kindergartenSymbol} />
          <LineItem label="רשות" value={form.authority} />
          <LineItem label="תאריך" value={form.reportDate} />
          <LineItem label="שם המדריכה או המדריך" value={form.instructorName} />
        </div>

        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginTop: "10px",
          }}
        >
          <thead>
            <tr style={{ background: "#6d28d9" }}>
              <th style={th}>כיתות / סוג ההדרכה</th>
              <th style={th}>הדרכה תוך כדי עבודה</th>
              <th style={th}>הדרכה רפלקטיבית</th>
              <th style={th}>משימות אופרטיביות</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} style={{ background: r.bg }}>
                <td style={{ ...td, fontWeight: 700 }}>
                  <div style={{ color: r.color }}>{r.label}</div>
                  {r.staff && form[`${r.key}Staff`] ? (
                    <div
                      style={{
                        fontSize: "11px",
                        color: "#475569",
                        fontWeight: 400,
                        marginTop: "4px",
                      }}
                    >
                      {form[`${r.key}Staff`]}
                    </div>
                  ) : null}
                </td>
                <td style={td}>{form[`${r.key}DuringWork`]}</td>
                <td style={td}>{form[`${r.key}Reflective`]}</td>
                <td style={td}>{form[`${r.key}Operational`]}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {form.notes ? (
          <div
            style={{
              marginTop: "22px",
              background: "#fffbeb",
              padding: "20px",
              borderRadius: "8px",
              borderRight: "4px solid #f59e0b",
            }}
          >
            <div
              style={{
                fontSize: "16px",
                fontWeight: 700,
                color: "#92400e",
                marginBottom: "10px",
              }}
            >
              הערות / דגשים לביקור הבא:
            </div>
            <div
              style={{
                fontSize: "13px",
                lineHeight: 1.8,
                whiteSpace: "pre-wrap",
                color: "#451a03",
              }}
            >
              {form.notes}
            </div>
          </div>
        ) : null}

        <div
          style={{
            marginTop: "36px",
            textAlign: "center",
            fontSize: "11px",
            color: "#475569",
            borderTop: "1px solid #e2e8f0",
            paddingTop: "18px",
          }}
        >
          נוצר מטופס התיעוד · {new Date().toLocaleDateString("he-IL")}
        </div>
      </div>
    );
  }
);

function LineItem({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ margin: "8px 0" }}>
      <strong style={{ color: "#5b21b6" }}>{label}:</strong> {value}
    </div>
  );
}
