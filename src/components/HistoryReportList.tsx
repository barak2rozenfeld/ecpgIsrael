"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SavedReport } from "@/components/ReportPlanTools";

export default function HistoryReportList({
  reports: initialReports,
}: {
  reports: SavedReport[];
}) {
  const router = useRouter();
  const [reports, setReports] = useState(initialReports);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function deleteReport(id: string) {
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
      <ul className="space-y-3">
        {reports.map((report) => (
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
                href={`/report?id=${encodeURIComponent(report.id)}`}
                className="rounded-full border border-violet-200 bg-white px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50"
              >
                פתיחת הדוח
              </Link>
              <button
                type="button"
                onClick={() => deleteReport(report.id)}
                disabled={busyId === report.id}
                className="rounded-full px-4 py-2 text-sm font-semibold text-rose-800 hover:underline disabled:opacity-60"
              >
                {busyId === report.id ? "מוחקים…" : "מחיקה"}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
