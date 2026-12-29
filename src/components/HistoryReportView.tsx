"use client";

import { hebrewError } from "@/lib/hebrew-error";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import EmailReportDialog from "@/components/EmailReportDialog";
import ReportDocument, { UnapprovedPrintNote } from "@/components/ReportDocument";
import type { SavedReport } from "@/components/ReportPlanTools";
import { HILI_REVIEW, forKindergarten, reportFileName, reportToForm } from "@/lib/report-form";
import { downloadReportDocx } from "@/lib/report-docx";
import { buildReportPdf } from "@/lib/report-pdf";
import { useBrandLogo } from "@/lib/use-brand-logo";
import {
  SHARE_BLOCKED_NOTE,
  SHARE_FALLBACK_NOTE,
  SHARE_READY_NOTE,
  pdfFileFromBlob,
  reportShareText,
  sharePreparedPdf,
  whatsappLink,
} from "@/lib/share-report";

export default function HistoryReportView({ report }: { report: SavedReport }) {
  const form = useMemo(() => reportToForm(report), [report]);
  const reportRef = useRef<HTMLDivElement>(null);
  const shareRef = useRef<HTMLButtonElement>(null);
  const preparedShareRef = useRef<{
    file: File;
    pdf: Awaited<ReturnType<typeof buildReportPdf>>;
  } | null>(null);
  const { brandLogo, logoReady } = useBrandLogo();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shareNote, setShareNote] = useState("");
  const [shareNeedsTap, setShareNeedsTap] = useState(false);
  const [shareLink, setShareLink] = useState("");
  const [checkedHere, setCheckedHere] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  /** Text that Hili wrote leaves the site only after a person approved it. */
  const needsReview = form[HILI_REVIEW] === "1" && !checkedHere;

  useEffect(() => {
    if (needsReview) return;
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
  }, [form, brandLogo, report, needsReview]);

  async function ensurePrepared() {
    await logoReady();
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
      await logoReady();
      const pdf = preparedShareRef.current?.pdf ?? (await buildReportPdf(node));
      pdf.save(reportFileName(form));
    } catch (err) {
      setError(hebrewError(err, "הורדת קובץ ה־PDF נכשלה"));
    } finally {
      setBusy(false);
    }
  }

  async function downloadWord() {
    setBusy(true);
    setError("");
    try {
      await logoReady();
      await downloadReportDocx(form, brandLogo);
    } catch (err) {
      setError(hebrewError(err, "הורדת קובץ ה־Word נכשלה"));
    } finally {
      setBusy(false);
    }
  }

  function sharePdf() {
    setError("");
    setShareNote("");
    setShareLink("");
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
        if (result === "blocked") {
          setShareNote(SHARE_BLOCKED_NOTE);
          setShareLink(whatsappLink(reportShareText(form.kindergartenName)));
        }
      });

    setBusy(true);
    const work = prepared ? deliver(prepared) : ensurePrepared().then(deliver);
    work
      .catch((err: Error) => {
        setError(hebrewError(err, "השיתוף נכשל"));
      })
      .finally(() => setBusy(false));
  }

  return (
    <div>
      {needsReview ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500 bg-amber-50 px-4 py-3">
          <p className="text-sm font-semibold text-amber-950">
            הילי מילאה חלק מהדוח, והוא עדיין לא אושר. צריך לקרוא אותו ולאשר, ואז אפשר להוריד,
            לשתף או להדפיס. הכפתור כאן פותח את ההפקה רק הפעם. לאישור קבוע פותחים את הדוח בעריכה.
          </p>
          <button
            type="button"
            onClick={() => {
              setCheckedHere(true);
              // This button disappears, so the focus moves to the next action.
              window.setTimeout(() => shareRef.current?.focus(), 0);
            }}
            className="rounded-full bg-amber-900 px-4 py-2 text-sm font-bold text-white"
          >
            בדקתי, אפשר להפיק
          </button>
        </div>
      ) : null}
      {form.kindergartenName.trim() ? (
        <Link
          href={`/report?visit=${encodeURIComponent(report.id)}`}
          className="mb-3 inline-flex rounded-full gradient-bg px-6 py-3 text-base font-bold text-white shadow-lg shadow-violet-500/30"
        >
          דוח חדש {forKindergarten(form.kindergartenName)}
        </Link>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button
          ref={shareRef}
          type="button"
          onClick={sharePdf}
          disabled={busy || needsReview}
          className="rounded-full bg-emerald-800 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-800/30 disabled:opacity-60"
        >
          {busy ? "הכנה" : shareNeedsTap ? "לשיתוף הקובץ בוואטסאפ" : "שיתוף בוואטסאפ"}
        </button>
        <button
          type="button"
          onClick={() => setEmailOpen(true)}
          disabled={busy || needsReview}
          className="rounded-full border border-violet-200 bg-white px-5 py-2.5 text-sm font-semibold text-violet-800 hover:bg-violet-50 disabled:opacity-60"
        >
          שליחה במייל
        </button>
        <button
          type="button"
          onClick={downloadPdf}
          disabled={busy || needsReview}
          className="rounded-full gradient-bg px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-500/30 disabled:opacity-60"
        >
          {busy ? "הכנה" : "הורדת PDF"}
        </button>
        <button
          type="button"
          onClick={downloadWord}
          disabled={busy || needsReview}
          className="rounded-full border border-violet-200 bg-white px-5 py-2.5 text-sm font-semibold text-violet-800 hover:bg-violet-50 disabled:opacity-60"
        >
          {busy ? "הכנה" : "הורדת Word"}
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          disabled={needsReview}
          className="rounded-full border border-violet-200 bg-white px-5 py-2.5 text-sm font-semibold text-violet-800 hover:bg-violet-50 disabled:opacity-60"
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
      {emailOpen ? (
        <EmailReportDialog
          form={form}
          buildPdf={async (options) => {
            await logoReady();
            const node = reportRef.current;
            if (!node) throw new Error("הדוח לא מוכן לשליחה");
            return buildReportPdf(node, options);
          }}
          onClose={() => setEmailOpen(false)}
        />
      ) : null}
      {error ? (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
      {shareNote ? (
        <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          {shareNote}
          {shareLink ? (
            <>
              {" "}
              <a href={shareLink} target="_blank" rel="noopener noreferrer" className="font-bold underline">
                פתיחת וואטסאפ
                <span className="sr-only"> (נפתח בחלון חדש)</span>
              </a>
            </>
          ) : null}
        </p>
      ) : null}
      {needsReview ? (
        <div id="report-print-root" className="hidden print:block">
          <UnapprovedPrintNote />
        </div>
      ) : null}
      <div
        id={needsReview ? undefined : "report-print-root"}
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
