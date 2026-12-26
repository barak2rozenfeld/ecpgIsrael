"use client";

import type { LocalDraft } from "@/lib/local-drafts";
import type { SaveStatus } from "@/lib/report-doc";

const actionCls =
  "rounded-full border border-current bg-white px-4 py-2 text-sm font-bold hover:bg-slate-50";

/** What happened to the text: saved, waiting, failed, or edited elsewhere. */
export function ReportSaveStatus({
  status,
  message,
  missing,
  hasName,
  onRetry,
  onLoadLatest,
  onSaveSeparately,
}: {
  status: SaveStatus;
  message: string;
  missing: boolean;
  hasName: boolean;
  onRetry: () => void;
  onLoadLatest: () => void;
  onSaveSeparately: () => void;
}) {
  if (status === "conflict") {
    return (
      <div role="alert" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
        <p>
          {message}{" "}
          {missing
            ? "אפשר לשמור את הטקסט שכאן כדוח חדש."
            : "אפשר לטעון את הגרסה העדכנית במקום הטקסט שכאן, או לשמור את הטקסט שכאן כדוח נפרד."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {missing ? null : (
            <button type="button" onClick={onLoadLatest} className={actionCls}>
              טעינת הגרסה העדכנית
            </button>
          )}
          <button type="button" onClick={onSaveSeparately} className={actionCls}>
            {missing ? "שמירה כדוח חדש" : "שמירה כדוח נפרד"}
          </button>
        </div>
      </div>
    );
  }

  if (status === "failed") {
    return (
      <div role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
        <p>
          הדוח עדיין לא נשמר באתר. {message} הטקסט נשמר בינתיים בדפדפן הזה, ואפשר להוריד PDF.
        </p>
        <button type="button" onClick={onRetry} className={`mt-3 ${actionCls}`}>
          ניסיון נוסף לשמירה
        </button>
      </div>
    );
  }

  const text = !hasName
    ? "אחרי מילוי שם המעון הדוח נשמר אוטומטית באתר"
    : status === "saving" || status === "waiting"
      ? "שמירה…"
      : status === "saved"
        ? "הדוח נשמר באתר, ואפשר לחזור אליו בעמוד הדוחות שלי"
        : "כל שינוי בטופס נשמר אוטומטית באתר";
  return (
    <p role="status" className="mt-4 text-center text-sm font-semibold text-slate-700">
      {text}
    </p>
  );
}

/** Text from this browser that never reached the site. */
export function UnsavedDrafts({
  drafts,
  onRestore,
  onDelete,
}: {
  drafts: LocalDraft[];
  onRestore: (draft: LocalDraft) => void;
  onDelete: (draft: LocalDraft) => void;
}) {
  if (!drafts.length) return null;
  return (
    <section
      aria-label="טקסט שלא נשמר"
      className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
    >
      <p className="font-semibold">
        בדפדפן הזה נמצא טקסט מדוח שלא נשמר או לא הורד. הוא נמחק אוטומטית אחרי 24 שעות.
      </p>
      <ul className="mt-3 space-y-2">
        {drafts.slice(0, 5).map((draft) => {
          const name = draft.form.kindergartenName?.trim() || "דוח בלי שם מעון";
          const time = new Date(draft.savedAt).toLocaleString("he-IL", {
            day: "numeric",
            month: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          });
          return (
            <li key={draft.docId} className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">
                {name} · {time}
              </span>
              <button
                type="button"
                onClick={() => onRestore(draft)}
                aria-label={`שחזור הטקסט של ${name}`}
                className={actionCls}
              >
                שחזור
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`למחוק את הטקסט שלא נשמר של ${name}?`)) onDelete(draft);
                }}
                aria-label={`מחיקת הטקסט של ${name}`}
                className="px-2 py-2 text-sm font-semibold underline-offset-2 hover:underline"
              >
                מחיקה
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
