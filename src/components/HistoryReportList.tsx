"use client";

import { hebrewError } from "@/lib/hebrew-error";
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import EmailReportDialog from "@/components/EmailReportDialog";
import ReportDocument from "@/components/ReportDocument";
import type { SavedReport } from "@/components/ReportPlanTools";
import { reportDateInRange } from "@/lib/report-dates";
import {
  HILI_REVIEW,
  emptyReportForm,
  forKindergarten,
  reportFileName,
  reportToForm,
  type ReportForm,
} from "@/lib/report-form";
import { downloadReportDocx } from "@/lib/report-docx";
import { buildReportPdf } from "@/lib/report-pdf";
import {
  SHARE_BLOCKED_NOTE,
  SHARE_FALLBACK_NOTE,
  SHARE_READY_NOTE,
  pdfFileFromBlob,
  reportShareText,
  sharePreparedPdf,
  whatsappLink,
} from "@/lib/share-report";
import { useBrandLogo } from "@/lib/use-brand-logo";

function uniqueValues(values: string[]) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort(
    (a, b) => a.localeCompare(b, "he")
  );
}

const sendCls =
  "rounded-full border border-violet-200 bg-white px-3 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50 disabled:opacity-60";

export default function HistoryReportList({
  reports: initialReports,
}: {
  reports: SavedReport[];
}) {
  const router = useRouter();
  const [reports, setReports] = useState(initialReports);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [kindergarten, setKindergarten] = useState("");
  const [instructor, setInstructor] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const { brandLogo, logoReady } = useBrandLogo();
  // State updates arrive too late to stop a second fast click, a ref does not.
  const pdfLock = useRef(false);
  const [pdfForm, setPdfForm] = useState(emptyReportForm);
  const [pdfBusyId, setPdfBusyId] = useState<string | null>(null);
  const pdfRef = useRef<HTMLDivElement>(null);
  const [emailReport, setEmailReport] = useState<SavedReport | null>(null);
  const [share, setShare] = useState<{
    id: string;
    note: string;
    needsTap: boolean;
    link: string;
  } | null>(null);
  const preparedShare = useRef<{
    id: string;
    file: File;
    pdf: Awaited<ReturnType<typeof buildReportPdf>>;
  } | null>(null);
  const hasFilters = Boolean(
    query.trim() || kindergarten || instructor || dateFrom || dateTo
  );

  const kindergartens = useMemo(
    () => uniqueValues(reports.map((report) => report.kindergarten_name)),
    [reports]
  );
  const instructors = useMemo(
    () => uniqueValues(reports.map((report) => report.instructor_name)),
    [reports]
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return reports.filter((report) => {
      if (kindergarten && report.kindergarten_name !== kindergarten) return false;
      if (instructor && report.instructor_name !== instructor) return false;
      if (!reportDateInRange(report.report_date || "", dateFrom, dateTo)) {
        return false;
      }
      if (needle) {
        const haystack = [
          report.kindergarten_name,
          report.instructor_name,
          report.report_date,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [reports, query, kindergarten, instructor, dateFrom, dateTo]);

  /** Draw the report in the hidden document, and return its node. */
  async function renderReport(form: ReportForm) {
    setPdfForm(form);
    await logoReady();
    const node = pdfRef.current;
    if (!node) throw new Error("הדוח לא מוכן להורדה");
    return node;
  }

  async function withReport(
    report: SavedReport,
    failure: string,
    work: (form: ReportForm) => Promise<void>
  ) {
    // All rows share one hidden document, so only one file is prepared at a time.
    if (pdfLock.current) return;
    pdfLock.current = true;
    setError("");
    setShare(null);
    setPdfBusyId(report.id);
    try {
      await work(reportToForm(report));
    } catch (err) {
      setError(hebrewError(err, failure));
    } finally {
      pdfLock.current = false;
      setPdfBusyId(null);
    }
  }

  function downloadPdf(report: SavedReport) {
    return withReport(report, "הורדת קובץ ה־PDF נכשלה", async (form) => {
      const pdf = await buildReportPdf(await renderReport(form));
      pdf.save(reportFileName(form));
    });
  }

  function downloadWord(report: SavedReport) {
    return withReport(report, "הורדת קובץ ה־Word נכשלה", async (form) => {
      await logoReady();
      await downloadReportDocx(form, brandLogo);
    });
  }

  function shareWhatsApp(report: SavedReport) {
    return withReport(report, "השיתוף נכשל", async (form) => {
      // A second tap shares the file that the first one made, without waiting.
      let ready = preparedShare.current;
      if (ready?.id !== report.id) {
        const pdf = await buildReportPdf(await renderReport(form));
        const file = await pdfFileFromBlob(pdf.output("blob"), reportFileName(form));
        ready = preparedShare.current = { id: report.id, file, pdf };
      }
      const { file, pdf } = ready;
      const result = await sharePreparedPdf({
        file,
        title: form.kindergartenName,
        text: reportShareText(form.kindergartenName),
        download: () => pdf.save(reportFileName(form)),
      });
      if (result === "needs-tap") {
        setShare({ id: report.id, note: SHARE_READY_NOTE, needsTap: true, link: "" });
      } else if (result === "fallback") {
        setShare({ id: report.id, note: SHARE_FALLBACK_NOTE, needsTap: false, link: "" });
      } else if (result === "blocked") {
        setShare({
          id: report.id,
          note: SHARE_BLOCKED_NOTE,
          needsTap: false,
          link: whatsappLink(reportShareText(form.kindergartenName)),
        });
      }
    });
  }

  async function deleteReport(id: string) {
    const confirmed = window.confirm("למחוק את הדוח השמור?");
    if (!confirmed) return;
    setError("");
    setBusyId(id);
    try {
      const res = await fetch(`/api/reports/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        setError(json.error || "מחיקת הדוח נכשלה");
        return;
      }
      setReports((current) => current.filter((report) => report.id !== id));
      router.refresh();
    } catch {
      setError("מחיקת הדוח נכשלה");
    } finally {
      setBusyId(null);
    }
  }

  if (reports.length === 0) {
    return (
      <div className="mt-8 rounded-2xl bg-violet-50 px-5 py-6">
        <p className="text-slate-700">עדיין אין דוחות שמורים.</p>
        <Link
          href="/report"
          className="mt-4 inline-flex rounded-full gradient-bg px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-500/30"
        >
          למילוי דוח ראשון
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-8">
      {error ? (
        <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}

      <div className="grid gap-3 rounded-2xl bg-violet-50 p-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-slate-800 sm:col-span-2">
          חיפוש
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5"
            placeholder="מעון, תאריך או שם"
          />
        </label>
        <label className="block text-sm font-semibold text-slate-800">
          מעון
          <select
            value={kindergarten}
            onChange={(e) => setKindergarten(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5"
          >
            <option value="">כל המעונות</option>
            {kindergartens.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-800">
          שם המדריכה או המדריך
          <select
            value={instructor}
            onChange={(e) => setInstructor(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5"
          >
            <option value="">כל השמות</option>
            {instructors.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-800">
          מתאריך
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5"
          />
        </label>
        <label className="block text-sm font-semibold text-slate-800">
          עד תאריך
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5"
          />
        </label>
        {hasFilters ? (
          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setKindergarten("");
                setInstructor("");
                setDateFrom("");
                setDateTo("");
              }}
              className="text-sm font-semibold text-violet-800 underline-offset-2 hover:underline"
            >
              ניקוי הסינון
            </button>
          </div>
        ) : null}
      </div>

      <p className="mt-4 text-sm text-slate-600">
        מוצגים {filtered.length} מתוך {reports.length} דוחות.
      </p>

      {filtered.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-white px-4 py-5 text-slate-700 ring-1 ring-slate-200">
          אין דוחות שמתאימים לסינון.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {filtered.map((report) => (
            <li
              key={report.id}
              className="space-y-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200"
            >
              <div>
                <p className="font-bold text-slate-900">
                  {report.kindergarten_name || "מעון"}
                </p>
                <p className="text-sm text-slate-600">
                  {report.report_date || "בלי תאריך"}
                  {report.instructor_name ? ` · ${report.instructor_name}` : ""}
                </p>
                {report.data?.[HILI_REVIEW] === "1" ? (
                  <p className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-950">
                    טיוטה של הילי, טרם אושרה
                  </p>
                ) : null}
              </div>
              {report.data?.[HILI_REVIEW] === "1" ? null : (
                <div
                  role="group"
                  aria-label={`שליחה והורדה, ${report.kindergarten_name || "מעון"}`}
                  className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                >
                  <button
                    type="button"
                    onClick={() => shareWhatsApp(report)}
                    disabled={pdfBusyId !== null}
                    className="rounded-full bg-emerald-800 px-3 py-2 text-sm font-bold text-white disabled:opacity-60"
                  >
                    {share?.id === report.id && share.needsTap ? "לשיתוף הקובץ" : "וואטסאפ"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShare(null);
                      setEmailReport(report);
                    }}
                    disabled={pdfBusyId !== null}
                    className={sendCls}
                  >
                    שליחה במייל
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadPdf(report)}
                    disabled={pdfBusyId !== null}
                    className={sendCls}
                  >
                    הורדת PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadWord(report)}
                    disabled={pdfBusyId !== null}
                    className={sendCls}
                  >
                    הורדת Word
                  </button>
                </div>
              )}
              {pdfBusyId === report.id ? (
                <p role="status" className="text-sm font-semibold text-slate-700">
                  מכינים את הקובץ…
                </p>
              ) : null}
              {share?.id === report.id ? (
                <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
                  {share.note}
                  {share.link ? (
                    <>
                      {" "}
                      <a href={share.link} target="_blank" rel="noopener noreferrer" className="font-bold underline">
                        פתיחת וואטסאפ
                        <span className="sr-only"> (נפתח בחלון חדש)</span>
                      </a>
                    </>
                  ) : null}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/history/${encodeURIComponent(report.id)}`}
                  className="rounded-full border border-violet-200 bg-white px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50"
                >
                  צפייה בדוח
                </Link>
                {report.data?.[HILI_REVIEW] === "1" ? (
                  <Link
                    href={`/history/${encodeURIComponent(report.id)}`}
                    className="rounded-full border border-amber-500 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-950 hover:bg-amber-100"
                  >
                    בדיקה ואישור
                  </Link>
                ) : null}
                {report.kindergarten_name.trim() ? (
                  <Link
                    href={`/report?visit=${encodeURIComponent(report.id)}`}
                    className="rounded-full gradient-bg px-4 py-2 text-sm font-bold text-white"
                  >
                    דוח חדש {forKindergarten(report.kindergarten_name)}
                  </Link>
                ) : null}
                <Link
                  href={`/report?from=${encodeURIComponent(report.id)}`}
                  className="rounded-full border border-violet-200 bg-white px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50"
                >
                  מילוי דוח דומה
                </Link>
                <button
                  type="button"
                  onClick={() => deleteReport(report.id)}
                  disabled={busyId === report.id}
                  className="rounded-full px-4 py-2 text-sm font-semibold text-rose-800 hover:underline disabled:opacity-60"
                >
                  {busyId === report.id ? "מחיקה" : "מחיקה"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {emailReport ? (
        <EmailReportDialog
          form={reportToForm(emailReport)}
          buildPdf={async (options) =>
            buildReportPdf(await renderReport(reportToForm(emailReport)), options)
          }
          onClose={() => setEmailReport(null)}
        />
      ) : null}
      <div
        aria-hidden
        style={{
          position: "fixed",
          top: 0,
          right: "-10000px",
          pointerEvents: "none",
        }}
      >
        <ReportDocument ref={pdfRef} form={pdfForm} brandLogo={brandLogo} />
      </div>
    </div>
  );
}
