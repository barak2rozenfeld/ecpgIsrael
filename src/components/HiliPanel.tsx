"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { emptyReportForm, mergeReportForm, type ReportForm } from "@/lib/report-form";
import type { SavedReport } from "@/components/ReportPlanTools";

type HiliUsage = {
  reportsUsed: number;
  reportsLimit: number;
  reportsRemaining: number;
  audioSecondsUsed: number;
  audioMinutesLimit: number;
  audioSecondsRemaining: number;
  maxAudioSeconds: number;
};

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type ReportMatch = {
  id: string;
  kindergartenName: string;
  instructorName: string;
  reportDate: string;
};

function newSessionId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `hili-${Date.now()}`;
}

export default function HiliPanel({
  canUseHili,
  brandLogo,
  currentForm,
  firstScreen = false,
  onApplyDraft,
  onOpenSavedReport,
  onStartNew,
  onStartManual,
}: {
  canUseHili: boolean;
  brandLogo: string | null;
  currentForm: ReportForm;
  firstScreen?: boolean;
  onApplyDraft: (draft: ReportForm) => void;
  onOpenSavedReport?: (report: SavedReport, asCopy: boolean) => void;
  onStartNew?: () => void;
  onStartManual?: () => void;
}) {
  const [mode, setMode] = useState<"manual" | "hili">("hili");
  const [available, setAvailable] = useState<boolean | null>(null);
  const [unavailableReason, setUnavailableReason] = useState<string | null>(null);
  const [usage, setUsage] = useState<HiliUsage | null>(null);
  const [consent, setConsent] = useState(false);
  const [inputMode, setInputMode] = useState<"type" | "record">("type");
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState<ReportForm>(emptyReportForm());
  const [matches, setMatches] = useState<ReportMatch[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [readyForForm, setReadyForForm] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const sessionId = useMemo(() => newSessionId(), []);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);

  useEffect(() => {
    if (!canUseHili) return;
    let cancelled = false;
    fetch("/api/hili/status")
      .then(async (res) => {
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setAvailable(false);
          return;
        }
        setAvailable(Boolean(json.available));
        setUnavailableReason(json.reason ?? null);
        setUsage(json.usage ?? null);
      })
      .catch(() => {
        if (!cancelled) setAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, [canUseHili]);

  useEffect(() => {
    return () => stopTracks();
  }, []);

  function stopTracks() {
    mediaRef.current?.stream.getTracks().forEach((track) => track.stop());
    if (timerRef.current) window.clearInterval(timerRef.current);
  }

  async function openSavedReport(reportId: string, asCopy: boolean) {
    const res = await fetch(`/api/reports/${encodeURIComponent(reportId)}`);
    const json = (await res.json().catch(() => null)) as {
      report?: SavedReport;
      error?: string;
    } | null;
    if (!res.ok || !json?.report) {
      throw new Error(json?.error || "לא ניתן לפתוח את הדוח השמור.");
    }
    onOpenSavedReport?.(json.report, asCopy);
    setMode("manual");
  }

  async function sendChat(content: string) {
    const nextMessages = [...messages, { role: "user" as const, content }];
    setMessages(nextMessages);
    setBusy(true);
    setError("");
    setMatches([]);
    try {
      const res = await fetch("/api/hili/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          consent,
          sessionId,
          messages: nextMessages,
          draft: mergeReportForm(currentForm, draft),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "הילי לא הצליחה לענות כרגע.");
      setMessages([...nextMessages, { role: "assistant", content: json.reply }]);
      if (json.draft) setDraft(json.draft as ReportForm);
      setReadyForForm(Boolean(json.readyForForm));
      if (json.usage) setUsage(json.usage);
      if (Array.isArray(json.matches)) setMatches(json.matches as ReportMatch[]);
      if (json.startNew) {
        onStartNew?.();
        if (json.draft) onApplyDraft(json.draft as ReportForm);
      }
      const openedId =
        json.openedReport && typeof json.openedReport.id === "string"
          ? json.openedReport.id
          : "";
      if (openedId) {
        await openSavedReport(openedId, Boolean(json.asCopy));
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSend(preset?: string) {
    const content = (preset ?? text).trim();
    if (!content || busy) return;
    if (!consent) {
      setError("לפני שליחה להילי צריך לאשר שהתוכן ישמש למילוי הדוח, לחיפוש, או לפתיחת דוח שמור.");
      return;
    }
    if (!preset) setText("");
    await sendChat(content);
  }

  async function startRecording() {
    setError("");
    if (!consent) {
      setError("לפני הקלטה להילי צריך לאשר שהתוכן ישמש למילוי טיוטת הדוח.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("ההקלטה אינה זמינה בדפדפן הזה. אפשר לכתוב את ההודעה.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.start();
      mediaRef.current = recorder;
      startedAtRef.current = Date.now();
      setSeconds(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setSeconds(elapsed);
        if (elapsed >= 8 * 60) {
          void finishRecording(false);
        }
      }, 250);
    } catch {
      setError("לא ניתן לגשת למיקרופון. אפשר לכתוב את ההודעה.");
    }
  }

  async function finishRecording(cancelled: boolean) {
    const recorder = mediaRef.current;
    if (!recorder) return;
    setRecording(false);
    if (timerRef.current) window.clearInterval(timerRef.current);
    const durationSeconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    const blob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        resolve(new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" }));
      };
      if (recorder.state !== "inactive") recorder.stop();
      else resolve(new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" }));
    });
    stopTracks();
    mediaRef.current = null;
    if (cancelled) return;

    setBusy(true);
    try {
      const payload = new FormData();
      payload.set("consent", "true");
      payload.set("sessionId", sessionId);
      payload.set("durationSeconds", String(durationSeconds));
      payload.set("audio", blob, "hili-audio.webm");
      const res = await fetch("/api/hili/transcribe", { method: "POST", body: payload });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "התמלול נכשל.");
      if (json.usage) setUsage(json.usage);
      const transcript = String(json.text ?? "").trim();
      if (!transcript) throw new Error("לא זוהה דיבור בהקלטה. אפשר לנסות שוב או לכתוב.");
      await sendChat(transcript);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (!canUseHili) {
    return (
      <p className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
        הילי הבוטית, מילוי דוח מהודעה או מהקלטה, כלולה במסלול המקצועי ובמסלול הארגוני.
        הטופס הידני נשאר פתוח.
      </p>
    );
  }

  const showChat = firstScreen || mode === "hili";

  return (
    <section className="mt-5 rounded-2xl border border-violet-100 bg-violet-50/70 p-4 sm:p-5">
      {firstScreen ? (
        <div className="flex flex-col gap-3 sm:flex-row">
          <p className="flex-1 rounded-xl bg-white px-4 py-3 text-sm font-bold text-violet-900 shadow">
            הילי העוזרת האישית
          </p>
          <button
            type="button"
            onClick={() => onStartManual?.()}
            className="flex-1 rounded-xl bg-transparent px-4 py-3 text-sm font-bold text-violet-800"
          >
            מילוי ידני
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => setMode("hili")}
            className={`flex-1 rounded-xl px-4 py-3 text-sm font-bold ${
              mode === "hili"
                ? "bg-white text-violet-900 shadow"
                : "bg-transparent text-violet-800"
            }`}
          >
            מילוי עם הילי
          </button>
          <button
            type="button"
            onClick={() => setMode("manual")}
            className={`flex-1 rounded-xl px-4 py-3 text-sm font-bold ${
              mode === "manual"
                ? "bg-white text-violet-900 shadow"
                : "bg-transparent text-violet-800"
            }`}
          >
            מילוי ידני
          </button>
        </div>
      )}

      {showChat ? (
        <div className="mt-4 space-y-4">
          <p className="text-sm text-slate-700">
            אפשר לבקש דוח חדש, לחפש דוח שמור, לפתוח דוח קודם, או לתאר ביקור בכתיבה או בהקלטה.
            הילי ממלאת רק מה שנאמר, ואחר כך צריך לבדוק ולאשר בטופס לפני PDF.
          </p>
          {usage ? (
            <p className="rounded-xl bg-white px-4 py-3 text-sm text-slate-700">
              שימוש החודש: נשארו {usage.reportsRemaining} מתוך {usage.reportsLimit} דוחות עם הילי.
              הקלטה עד 8 דקות. נשארו כ־{Math.floor(usage.audioSecondsRemaining / 60)} דקות הקלטה החודש.
            </p>
          ) : null}
          {available === null ? (
            <p role="status" className="rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-700">
              טעינה
            </p>
          ) : available === false ? (
            <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
              {unavailableReason === "provider_quota"
                ? "הילי לא זמינה כרגע בגלל מכסת הספק. אפשר למלא את הדוח בטופס הידני."
                : "הילי עדיין לא זמינה כרגע. אפשר למלא את הדוח בטופס הידני."}
            </p>
          ) : (
            <>
              <label className="flex items-start gap-3 text-sm text-slate-800">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-1"
                />
                <span>
                  מאשרים שההודעה, ההקלטה, ורשימת הדוחות השמורים של החשבון יישלחו לשרת
                  ולספק הבינה המלאכותית רק כדי למלא טיוטה, לחפש דוח, או לפתוח דוח שמור.
                  ההקלטה נמחקת אחרי התמלול. האחריות לבדיקה ולאישור נשארת אצל מי שמפיק את הדוח.
                </span>
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setInputMode("type")}
                  className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                    inputMode === "type" ? "bg-violet-800 text-white" : "bg-white text-violet-800"
                  }`}
                >
                  כתיבה
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode("record")}
                  className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                    inputMode === "record" ? "bg-violet-800 text-white" : "bg-white text-violet-800"
                  }`}
                >
                  הקלטה
                </button>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => void handleSend("אפשר להתחיל דוח חדש")}
                  disabled={busy}
                  className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-violet-800 disabled:opacity-60"
                >
                  דוח חדש
                </button>
                <button
                  type="button"
                  onClick={() => void handleSend("הציגי את הדוחות האחרונים")}
                  disabled={busy}
                  className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-violet-800 disabled:opacity-60"
                >
                  חיפוש דוח שמור
                </button>
              </div>
              <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl bg-white p-3">
                {messages.length === 0 ? (
                  <p className="text-sm text-slate-600">
                    אפשר לבקש דוח חדש, לחפש דוח קודם, או לתאר את הביקור. הילי תשאל רק על מה שחסר.
                  </p>
                ) : (
                  messages.map((message, index) => (
                    <p
                      key={`${message.role}-${index}`}
                      className={`rounded-xl px-3 py-2 text-sm ${
                        message.role === "user"
                          ? "bg-violet-100 text-slate-900"
                          : "bg-slate-50 text-slate-800"
                      }`}
                    >
                      {message.content}
                    </p>
                  ))
                )}
              </div>
              {matches.length ? (
                <ul className="space-y-2">
                  {matches.map((report) => (
                    <li key={report.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setBusy(true);
                          setError("");
                          void openSavedReport(report.id, false)
                            .catch((err: Error) => setError(err.message))
                            .finally(() => setBusy(false));
                        }}
                        className="flex w-full items-center justify-between rounded-xl bg-white px-4 py-3 text-right ring-1 ring-slate-200 hover:bg-violet-50"
                      >
                        <span className="text-sm font-semibold text-slate-900">
                          {report.kindergartenName || "מעון בלי שם"}
                        </span>
                        <span className="text-sm text-slate-600">
                          {report.reportDate || "בלי תאריך"}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              {inputMode === "type" ? (
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-800">
                    הודעה להילי
                    <textarea
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      rows={3}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900"
                      placeholder="אפשר לבקש דוח חדש, לחפש דוח שמור, או לתאר את הביקור"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleSend()}
                    disabled={busy}
                    className="rounded-xl bg-violet-800 px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
                  >
                    {busy ? "שליחה" : "שליחה להילי"}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-slate-700">
                    מקליטים אחרי הביקור, בלי ילדים ברקע. עד 8 דקות.
                    {recording ? ` ההקלטה רצה: ${seconds} שניות.` : ""}
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    {!recording ? (
                      <button
                        type="button"
                        onClick={() => void startRecording()}
                        disabled={busy}
                        className="rounded-xl bg-violet-800 px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
                      >
                        התחלת הקלטה
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => void finishRecording(false)}
                          className="rounded-xl bg-violet-800 px-4 py-3 text-sm font-bold text-white"
                        >
                          סיום ותמלול
                        </button>
                        <button
                          type="button"
                          onClick={() => void finishRecording(true)}
                          className="rounded-xl border border-violet-300 bg-white px-4 py-3 text-sm font-bold text-violet-800"
                        >
                          ביטול הקלטה
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
              {readyForForm ? (
                <div className="space-y-3 rounded-xl bg-white p-4">
                  <p className="text-sm font-semibold text-slate-800">
                    זו טיוטה. צריך לבדוק ולאשר בטופס לפני הפקת PDF.
                  </p>
                  {brandLogo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={brandLogo}
                      alt="הלוגו האישי בטיוטה"
                      className="h-16 w-auto max-w-full object-contain"
                    />
                  ) : null}
                  <ul className="space-y-1 text-sm text-slate-700">
                    {[
                      ["שם המעון", draft.kindergartenName || currentForm.kindergartenName],
                      ["תאריך", draft.reportDate || currentForm.reportDate],
                      ["שם המדריכה או המדריך", draft.instructorName || currentForm.instructorName],
                      ["הערות", draft.notes || currentForm.notes],
                    ]
                      .filter(([, value]) => value.trim())
                      .map(([label, value]) => (
                        <li key={label}>
                          <span className="font-semibold">{label}: </span>
                          {value}
                        </li>
                      ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => {
                      onApplyDraft(mergeReportForm(currentForm, draft));
                      setMode("manual");
                    }}
                    className="rounded-xl bg-emerald-800 px-4 py-3 text-sm font-bold text-white"
                  >
                    מעבר לטופס לבדיקה
                  </button>
                </div>
              ) : null}
            </>
          )}
          {busy ? (
            <p role="status" className="text-sm font-semibold text-slate-700">
              עיבוד
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
