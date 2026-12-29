"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal, flushSync } from "react-dom";
import EmailReportDialog from "@/components/EmailReportDialog";
import ReportDocument from "@/components/ReportDocument";
import { hebrewError } from "@/lib/hebrew-error";
import { getLiveExport, getLiveReport, subscribeLiveReport, type HiliDelivery } from "@/lib/hili-bridge";
import { downloadReportDocx } from "@/lib/report-docx";
import {
  HILI_REVIEW,
  emptyReportForm,
  forKindergarten,
  reportFileName,
  reportToForm,
  type ReportForm,
} from "@/lib/report-form";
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

type Way = Exclude<HiliDelivery, "any">;
type Pdf = Awaited<ReturnType<typeof buildReportPdf>>;

const WAYS: [Way, string][] = [
  ["whatsapp", "שיתוף בוואטסאפ"],
  ["email", "שליחה במייל"],
  ["pdf", "הורדת PDF"],
  ["word", "הורדת Word"],
  ["print", "הדפסה"],
];

const plainCls =
  "min-h-10 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-violet-800 ring-1 ring-violet-200 hover:bg-violet-50 disabled:opacity-60";
const mainCls =
  "min-h-10 rounded-xl bg-violet-800 px-3 py-2 text-sm font-bold text-white disabled:opacity-60";

async function loadSaved(id: string) {
  const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, { cache: "no-store" });
  const json = (await res.json().catch(() => null)) as {
    report?: Parameters<typeof reportToForm>[0];
    error?: string;
  } | null;
  if (!res.ok || !json?.report) throw new Error(json?.error || "לא ניתן לטעון את הדוח כרגע.");
  return reportToForm(json.report);
}

function blocked(form: ReportForm) {
  if (form[HILI_REVIEW] === "1") {
    return "הילי מילאה חלק מהדוח. לפני הורדה או שליחה צריך לבדוק אותו בטופס וללחוץ על ״בדקתי ואישרתי״.";
  }
  if (!form.kindergartenName.trim() || !form.instructorName.trim()) {
    return "לפני הורדה או שליחה צריך למלא בטופס את שם המעון ואת שם המדריכה או המדריך.";
  }
  return "";
}

/**
 * Download and sending of one report inside Hili's chat. Nothing leaves the
 * site before a button here is pressed, and a draft that was not approved stays.
 */
export default function HiliReportActions({
  reportId,
  name,
  date,
  delivery,
  email,
  brandLogo,
  fromForm = false,
  onOpen,
  onNewVisit,
  onLeave,
}: {
  reportId: string;
  name: string;
  date: string;
  delivery: HiliDelivery;
  email: string;
  brandLogo: string | null;
  /** The report is on its way to the form and may not be saved yet. */
  fromForm?: boolean;
  onOpen: () => void;
  onNewVisit: () => void;
  /** Make room for the form, for example on a phone. */
  onLeave: () => void;
}) {
  const [form, setForm] = useState<ReportForm | null>(null);
  const [drawn, setDrawn] = useState(emptyReportForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [link, setLink] = useState("");
  const [needsTap, setNeedsTap] = useState(false);
  const [mail, setMail] = useState<ReportForm | null>(null);
  const nodeRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const lock = useRef(false);
  const prepared = useRef<{ key: string; file: File; pdf: Pdf } | null>(null);

  const live = useSyncExternalStore(subscribeLiveReport, getLiveReport, () => null);
  const liveForm = () => {
    const live = getLiveReport();
    return live?.docId === reportId ? live.form : null;
  };

  useEffect(() => {
    if (fromForm) return;
    let cancelled = false;
    const live = getLiveReport();
    const first = live?.docId === reportId ? Promise.resolve(live.form) : loadSaved(reportId);
    first.then(
      (loaded) => {
        if (!cancelled) setForm(loaded);
      },
      (err: Error) => {
        if (!cancelled) setError(hebrewError(err, "לא ניתן לטעון את הדוח כרגע."));
      }
    );
    return () => {
      cancelled = true;
    };
  }, [reportId, fromForm]);

  async function draw(next: ReportForm) {
    flushSync(() => setDrawn(next));
    const node = nodeRef.current;
    if (!node) throw new Error("הדוח לא מוכן להורדה");
    await Promise.all([...node.querySelectorAll("img")].map((img) => img.decode().catch(() => {})));
    return node;
  }

  function delivered() {
    if (liveForm()) getLiveExport()?.delivered();
  }

  async function run(way: Way) {
    if (lock.current) return;
    setError("");
    setNote("");
    setLink("");
    if (way === "print") {
      if (liveForm() && getLiveExport()) getLiveExport()?.print();
      else onOpen();
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      // The text is read again, so an edit or an approval made meanwhile counts.
      const ready = prepared.current;
      const again = way === "whatsapp" && needsTap && ready && form;
      const latest = liveForm() ?? (again ? form : await loadSaved(reportId));
      setForm(latest);
      if (blocked(latest)) return;
      if (way === "email") {
        setMail(latest);
        return;
      }
      if (liveForm() && !again) await getLiveExport()?.save();
      const current = liveForm() ?? latest;
      if (blocked(current)) {
        setForm(current);
        return;
      }
      if (way === "word") {
        await downloadReportDocx(current, brandLogo);
        delivered();
        setNote("קובץ ה־Word ירד למכשיר.");
        return;
      }
      if (way === "pdf") {
        const pdf = await buildReportPdf(await draw(current));
        pdf.save(reportFileName(current));
        delivered();
        setNote("קובץ ה־PDF ירד למכשיר.");
        return;
      }
      const key = JSON.stringify(current);
      let share = prepared.current;
      if (share?.key !== key) {
        const pdf = await buildReportPdf(await draw(current));
        const file = await pdfFileFromBlob(pdf.output("blob"), reportFileName(current));
        share = prepared.current = { key, file, pdf };
      }
      const { file, pdf } = share;
      const text = reportShareText(current.kindergartenName);
      const result = await sharePreparedPdf({
        file,
        title: current.kindergartenName,
        text,
        download: () => pdf.save(reportFileName(current)),
      });
      setNeedsTap(result === "needs-tap");
      if (result === "needs-tap") setNote(SHARE_READY_NOTE);
      if (result === "fallback") setNote(SHARE_FALLBACK_NOTE);
      if (result === "blocked") {
        setNote(SHARE_BLOCKED_NOTE);
        setLink(whatsappLink(text));
      }
      if (result === "shared" || result === "fallback" || result === "blocked") delivered();
    } catch (err) {
      console.error("hili export failed", err);
      setError(hebrewError(err as Error, "לא הצלחנו להכין את הקובץ. אפשר לנסות שוב."));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const onScreen = live?.docId === reportId ? live.form : null;
  const shown = onScreen ?? form;
  const stop = shown ? blocked(shown) : "";
  const title = shown?.kindergartenName.trim() || name || "מעון בלי שם";
  const when = shown?.reportDate.trim() || date;
  const isLive = Boolean(onScreen);
  const loaded = Boolean(shown);
  useEffect(() => {
    // The buttons appear after the chat already scrolled down.
    if (loaded) cardRef.current?.scrollIntoView({ block: "nearest" });
  }, [loaded, stop]);
  if (fromForm && !onScreen) return null;
  const ways = WAYS.filter(([way]) => way !== "print" || delivery === "print" || isLive).sort(
    ([a], [b]) => Number(b === delivery) - Number(a === delivery)
  );

  return (
    <div ref={cardRef} role="group" aria-label={`הורדה ושליחה, ${title}`} className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-violet-200">
      <p className="text-sm font-bold text-slate-900">
        {title}
        {when ? <span className="font-normal text-slate-600"> · {when}</span> : null}
      </p>
      {!shown && !error ? (
        <p role="status" className="text-sm text-slate-700">טעינת הדוח</p>
      ) : null}
      {stop ? (
        <>
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-950">{stop}</p>
          <button
            type="button"
            className={mainCls}
            onClick={() => {
              if (liveForm() && getLiveExport()) {
                onLeave();
                getLiveExport()?.review();
              } else onOpen();
            }}
          >
            מעבר לטופס לבדיקה
          </button>
        </>
      ) : shown ? (
        <div className="grid grid-cols-2 gap-2">
          {ways.map(([way, text]) => (
            <button
              key={way}
              type="button"
              disabled={busy}
              onClick={() => void run(way)}
              className={`${way === delivery ? `${mainCls} col-span-2` : plainCls}`}
            >
              {way === "whatsapp" && needsTap
                ? "לשיתוף הקובץ בוואטסאפ"
                : way === "print" && !isLive
                  ? "פתיחה בטופס להדפסה"
                  : text}
            </button>
          ))}
        </div>
      ) : null}
      {busy ? <p role="status" className="text-sm font-semibold text-slate-700">הכנת הקובץ…</p> : null}
      {note ? (
        <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900">
          {note}
          {link ? (
            <>
              {" "}
              <a href={link} target="_blank" rel="noopener noreferrer" className="font-bold underline">
                פתיחת וואטסאפ<span className="sr-only"> (נפתח בחלון חדש)</span>
              </a>
            </>
          ) : null}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800">{error}</p>
      ) : null}
      <div className="flex flex-wrap gap-x-4">
        {!isLive && !stop ? (
          <button type="button" onClick={onOpen} className="min-h-9 text-sm font-semibold text-violet-800 underline underline-offset-2">
            פתיחה בטופס
          </button>
        ) : null}
        {shown?.kindergartenName.trim() && !fromForm ? (
          <button type="button" onClick={onNewVisit} className="min-h-9 text-right text-sm font-semibold text-violet-800 underline underline-offset-2">
            דוח חדש {forKindergarten(shown.kindergartenName)}
          </button>
        ) : null}
      </div>
      {typeof document !== "undefined"
        ? createPortal(
            <>
              {mail ? (
                <EmailReportDialog
                  form={mail}
                  initialTo={email}
                  buildPdf={async (options) => {
                    const current = liveForm() ?? mail;
                    const reason = blocked(current);
                    if (reason) throw new Error(reason);
                    if (liveForm()) await getLiveExport()?.save();
                    return buildReportPdf(await draw(current), options);
                  }}
                  onSent={delivered}
                  onClose={() => setMail(null)}
                />
              ) : null}
              <div aria-hidden className="print:hidden" style={{ position: "fixed", top: 0, right: "-10000px", pointerEvents: "none" }}>
                <ReportDocument ref={nodeRef} form={drawn} brandLogo={brandLogo} />
              </div>
            </>,
            document.body
          )
        : null}
    </div>
  );
}
