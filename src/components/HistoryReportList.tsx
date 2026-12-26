"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ReportDocument from "@/components/ReportDocument";
import type { PlanFeatures, SavedReport } from "@/components/ReportPlanTools";
import { reportDateInRange } from "@/lib/report-dates";
import { emptyReportForm, reportFileName, reportToForm } from "@/lib/report-form";
import { buildReportPdf } from "@/lib/report-pdf";

function uniqueValues(values: string[]) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort(
    (a, b) => a.localeCompare(b, "he")
  );
}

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
  const [brandLogo, setBrandLogo] = useState<string | null>(null);
  const [pdfForm, setPdfForm] = useState(emptyReportForm);
  const [pdfBusyId, setPdfBusyId] = useState<string | null>(null);
  const pdfRef = useRef<HTMLDivElement>(null);
  const hasFilters = Boolean(
    query.trim() || kindergarten || instructor || dateFrom || dateTo
  );

  useEffect(() => {
    fetch("/api/account/plan")
      .then((res) => (res.ok ? res.json() : null))
      .then((plan: PlanFeatures | null) => {
        setBrandLogo(plan?.brandLogo ?? null);
      })
      .catch(() => setBrandLogo(null));
  }, []);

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

  async function downloadPdf(report: SavedReport) {
    // All rows share one hidden document, so only one file is prepared at a time.
    if (pdfBusyId) return;
    setError("");
    setPdfBusyId(report.id);
    const form = reportToForm(report);
    setPdfForm(form);
    try {
      await new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });
      const node = pdfRef.current;
      if (!node) throw new Error("הדוח לא מוכן להורדה");
      const pdf = await buildReportPdf(node);
      pdf.save(reportFileName(form));
    } catch (err) {
      setError((err as Error).message || "הורדת קובץ ה־PDF נכשלה");
    } finally {
      setPdfBusyId(null);
    }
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
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200"
            >
              <div>
                <p className="font-bold text-slate-900">
                  {report.kindergarten_name || "מעון"}
                </p>
                <p className="text-sm text-slate-600">
                  {report.report_date || "בלי תאריך"}
                  {report.instructor_name ? ` · ${report.instructor_name}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/history/${encodeURIComponent(report.id)}`}
                  className="rounded-full border border-violet-200 bg-white px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50"
                >
                  צפייה בדוח
                </Link>
                <button
                  type="button"
                  onClick={() => downloadPdf(report)}
                  disabled={pdfBusyId !== null}
                  className="rounded-full border border-violet-200 bg-white px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50 disabled:opacity-60"
                >
                  {pdfBusyId === report.id ? "הכנה" : "הורדת PDF"}
                </button>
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
