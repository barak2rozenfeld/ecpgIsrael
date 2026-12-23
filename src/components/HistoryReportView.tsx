"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import ReportDocument from "@/components/ReportDocument";
import type { PlanFeatures, SavedReport } from "@/components/ReportPlanTools";
import { reportFileName, reportToForm } from "@/lib/report-form";
import { buildReportPdf } from "@/lib/report-pdf";

export default function HistoryReportView({ report }: { report: SavedReport }) {
  const form = reportToForm(report);
  const reportRef = useRef<HTMLDivElement>(null);
  const [brandLogo, setBrandLogo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/account/plan")
      .then((res) => (res.ok ? res.json() : null))
      .then((plan: PlanFeatures | null) => {
        setBrandLogo(plan?.brandLogo ?? null);
      })
      .catch(() => setBrandLogo(null));
  }, []);

  async function downloadPdf() {
    const node = reportRef.current;
    if (!node) return;
    setBusy(true);
    setError("");
    try {
      const pdf = await buildReportPdf(node);
      pdf.save(reportFileName(form));
    } catch (err) {
      setError((err as Error).message || "הורדת קובץ ה־PDF נכשלה");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={downloadPdf}
          disabled={busy}
          className="rounded-full gradient-bg px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-500/30 disabled:opacity-60"
        >
          {busy ? "הכנה" : "הורדת PDF"}
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-full border border-violet-200 bg-white px-5 py-2.5 text-sm font-semibold text-violet-800 hover:bg-violet-50"
        >
          הדפסה
        </button>
        <Link
          href={`/report?from=${encodeURIComponent(report.id)}`}
          className="rounded-full border border-violet-200 bg-white px-5 py-2.5 text-sm font-semibold text-violet-800 hover:bg-violet-50"
        >
          מילוי דוח דומה
        </Link>
        <Link
          href={`/report?id=${encodeURIComponent(report.id)}`}
          className="rounded-full border border-violet-200 bg-white px-5 py-2.5 text-sm font-semibold text-violet-800 hover:bg-violet-50"
        >
          עריכת הדוח
        </Link>
        <Link
          href="/history"
          className="rounded-full border border-violet-200 bg-white px-5 py-2.5 text-sm font-semibold text-violet-800 hover:bg-violet-50"
        >
          חזרה לדוחות שלי
        </Link>
      </div>
      {error ? (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
      <div
        id="report-print-root"
        className="mt-6 overflow-x-auto rounded-[2rem] border border-slate-200 bg-white p-4 shadow-lg"
      >
        <ReportDocument form={form} brandLogo={brandLogo} />
      </div>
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
