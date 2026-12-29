"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { hebrewError } from "@/lib/hebrew-error";
import { MAX_EMAIL_PDF_BYTES, type ReportForm } from "@/lib/report-form";
import type { buildReportPdf } from "@/lib/report-pdf";
import { emailIssue } from "@/lib/validate";

type PdfOptions = Parameters<typeof buildReportPdf>[1];

/** Mounted only while open. */
export default function EmailReportDialog({
  form,
  buildPdf,
  initialTo = "",
  onSent,
  onClose,
}: {
  form: ReportForm;
  /** Filled in for the user, who still has to press send. */
  initialTo?: string;
  buildPdf: (options?: PdfOptions) => ReturnType<typeof buildReportPdf>;
  onSent?: () => void;
  onClose: () => void;
}) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [to, setTo] = useState(initialTo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    // The browser keeps the focus inside and gives it back when the dialog closes.
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function send(event: FormEvent) {
    event.preventDefault();
    const issue = emailIssue(to);
    if (issue) {
      setError(issue);
      return;
    }
    setError("");
    setBusy(true);
    try {
      let file = (await buildPdf()).output("blob");
      if (file.size > MAX_EMAIL_PDF_BYTES) {
        file = (await buildPdf({ scale: 1.4, quality: 0.8 })).output("blob");
      }
      if (file.size > MAX_EMAIL_PDF_BYTES) {
        setError("הקובץ גדול מדי לשליחה במייל. אפשר להוריד אותו ולצרף אותו להודעה.");
        return;
      }
      const body = new FormData();
      body.set("to", to.trim());
      body.set("kindergartenName", form.kindergartenName);
      body.set("reportDate", form.reportDate);
      body.set("file", file, "report.pdf");
      const res = await fetch("/api/reports/email", { method: "POST", body });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(json?.error || "שליחת המייל נכשלה. אפשר לנסות שוב.");
        return;
      }
      setSentTo(to.trim());
      onSent?.();
    } catch (err) {
      setError(hebrewError(err as Error, "שליחת המייל נכשלה"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      dir="rtl"
      aria-labelledby={`${id}-title`}
      onClose={onClose}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-3xl bg-white p-6 text-right text-slate-800 shadow-2xl backdrop:bg-slate-900/50"
    >
      <h2 id={`${id}-title`} className="text-xl font-extrabold text-slate-900">
        שליחת הדוח במייל
      </h2>
      {sentTo ? (
        <>
          <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
            הדוח נשלח אל{" "}
            <span dir="ltr" className="break-all">
              {sentTo}
            </span>
            . אם ההודעה לא מופיעה, כדאי לבדוק בתיקיית הספאם.
          </p>
          <button
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
            className="mt-4 rounded-full gradient-bg px-6 py-2.5 text-sm font-bold text-white"
          >
            סגירה
          </button>
        </>
      ) : (
        <form onSubmit={send} noValidate>
          <p className="mt-2 text-sm leading-6 text-slate-700">
            קובץ ה־PDF יישלח מהאתר כקובץ מצורף, ותשובה להודעה תגיע לאימייל של החשבון.
          </p>
          <label className="mt-4 block text-sm font-semibold">
            אימייל של מי שמקבלים את הדוח
            <input
              type="email"
              dir="ltr"
              autoFocus
              value={to}
              onChange={(e) => setTo(e.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${id}-error` : undefined}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-left font-normal outline-none focus:border-violet-700 focus:ring-4 focus:ring-violet-200"
            />
          </label>
          {error ? (
            <p id={`${id}-error`} role="alert" className="mt-3 rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800">
              {error}
            </p>
          ) : null}
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={busy}
              className="rounded-full gradient-bg px-6 py-2.5 text-sm font-bold text-white disabled:opacity-60"
            >
              {busy ? "שליחה…" : "שליחה"}
            </button>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-full border border-violet-200 px-6 py-2.5 text-sm font-semibold text-violet-800"
            >
              ביטול
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
