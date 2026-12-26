"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import ReportDocument from "@/components/ReportDocument";
import type { PlanFeatures, SavedReport } from "@/components/ReportPlanTools";
import { reportFileName, reportToForm } from "@/lib/report-form";
import { buildReportPdf } from "@/lib/report-pdf";
import {
  SHARE_FALLBACK_NOTE,
  SHARE_READY_NOTE,
  pdfFileFromBlob,
  reportShareText,
  sharePreparedPdf,
} from "@/lib/share-report";

export default function HistoryReportView({ report }: { report: SavedReport }) {
  const form = useMemo(() => reportToForm(report), [report]);
  const reportRef = useRef<HTMLDivElement>(null);
  const preparedShareRef = useRef<{
    file: File;
    pdf: Awaited<ReturnType<typeof buildReportPdf>>;
  } | null>(null);
  const [brandLogo, setBrandLogo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shareNote, setShareNote] = useState("");
  const [shareNeedsTap, setShareNeedsTap] = useState(false);

  useEffect(() => {
    fetch("/api/account/plan")
      .then((res) => (res.ok ? res.json() : null))
      .then((plan: PlanFeatures | null) => {
        setBrandLogo(plan?.brandLogo ?? null);
      })
      .catch(() => setBrandLogo(null));
  }, []);

  useEffect(() => {
    let cancelled = false;
    // A file that was prepared before the logo arrived is out of date.
    preparedShareRef.current = null;
    const timer = window.setTimeout(() => {
      const node = reportRef.current;
      if (!node) return;
      buildReportPdf(node)
        .then(async (pdf) => {
          if (cancelled) return;
          const file = await pdfFileFromBlob(
            pdf.output("blob"),
            reportFileName(form)
          );
          if (cancelled) return;
          preparedShareRef.current = { file, pdf };
        })
        .catch(() => {
          if (!cancelled) preparedShareRef.current = null;
        });
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [form, brandLogo, report]);

  async function ensurePrepared() {
    if (preparedShareRef.current) return preparedShareRef.current;
    const node = reportRef.current;
    if (!node) throw new Error("הדוח לא מוכן לשיתוף");
    const pdf = await buildReportPdf(node);
    const file = await pdfFileFromBlob(pdf.output("blob"), reportFileName(form));
    preparedShareRef.current = { file, pdf };
    return preparedShareRef.current;
  }

  async function downloadPdf() {
    const node = reportRef.current;
    if (!node) return;
    setBusy(true);
    setError("");
    try {
      const pdf = preparedShareRef.current?.pdf ?? (await buildReportPdf(node));
      pdf.save(reportFileName(form));
    } catch (err) {
      setError((err as Error).message || "הורדת קובץ ה־PDF נכשלה");
    } finally {
      setBusy(false);
    }
  }

  function sharePdf() {
    setError("");
    setShareNote("");
    const prepared = preparedShareRef.current;
    const deliver = (
      ready: NonNullable<typeof preparedShareRef.current>
    ) =>
      sharePreparedPdf({
        file: ready.file,
        title: form.kindergartenName,
        text: reportShareText(form.kindergartenName),
        download: () => ready.pdf.save(reportFileName(form)),
      }).then((result) => {
        if (result === "needs-tap") {
          setShareNeedsTap(true);
          setShareNote(SHARE_READY_NOTE);
          return;
        }
        setShareNeedsTap(false);
        if (result === "fallback") setShareNote(SHARE_FALLBACK_NOTE);
      });

    setBusy(true);
    const work = prepared ? deliver(prepared) : ensurePrepared().then(deliver);
    work
      .catch((err: Error) => {
        setError(err.message || "השיתוף נכשל");
      })
      .finally(() => setBusy(false));
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={sharePdf}
          disabled={busy}
          className="rounded-full bg-emerald-800 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-800/30 disabled:opacity-60"
        >
          {busy ? "הכנה" : shareNeedsTap ? "לשיתוף הקובץ בוואטסאפ" : "שיתוף בוואטסאפ"}
        </button>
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
      {shareNote ? (
        <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          {shareNote}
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
