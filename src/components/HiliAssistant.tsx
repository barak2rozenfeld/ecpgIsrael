"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import HiliAvatar from "@/components/HiliAvatar";
import {
  HILI_APPLY_EVENT,
  HILI_NEW_EVENT,
  HILI_OPEN_EVENT,
  markStartNewReport,
  readStoredForm,
  writeStoredDraft,
  type HiliChatMessage,
} from "@/lib/hili-bridge";
import { emptyReportForm, mergeReportForm, type ReportForm } from "@/lib/report-form";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

type HiliUsage = {
  reportsUsed: number;
  reportsLimit: number;
  reportsRemaining: number;
  audioSecondsUsed: number;
  audioMinutesLimit: number;
  audioSecondsRemaining: number;
  maxAudioSeconds: number;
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

export default function HiliAssistant() {
  const router = useRouter();
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [brandLogo, setBrandLogo] = useState<string | null>(null);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [unavailableReason, setUnavailableReason] = useState<string | null>(null);
  const [usage, setUsage] = useState<HiliUsage | null>(null);
  const [consent, setConsent] = useState(false);
  const [inputMode, setInputMode] = useState<"type" | "record">("type");
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<HiliChatMessage[]>([]);
  const [draft, setDraft] = useState<ReportForm>(emptyReportForm());
  const [matches, setMatches] = useState<ReportMatch[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [readyForForm, setReadyForForm] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const sessionId = useMemo(() => newSessionId(), []);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    let cancelled = false;

    async function syncAccess() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        if (!cancelled) {
          setVisible(false);
          setOpen(false);
        }
        return;
      }
      const planRes = await fetch("/api/account/plan");
      if (!planRes.ok) {
        if (!cancelled) setVisible(false);
        return;
      }
      const plan = (await planRes.json()) as {
        canUseHili?: boolean;
        brandLogo?: string | null;
      };
      if (cancelled) return;
      setVisible(Boolean(plan.canUseHili));
      setBrandLogo(plan.brandLogo ?? null);
    }

    syncAccess().catch(() => {
      if (!cancelled) setVisible(false);
    });
    const { data } = supabase.auth.onAuthStateChange(() => {
      syncAccess().catch(() => {
        if (!cancelled) setVisible(false);
      });
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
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
  }, [visible]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    return () => stopTracks();
  }, []);

  function stopTracks() {
    mediaRef.current?.stream.getTracks().forEach((track) => track.stop());
    if (timerRef.current) window.clearInterval(timerRef.current);
  }

  function goToReport(path: string) {
    if (pathname === "/report" || pathname.startsWith("/report?")) {
      return;
    }
    router.push(path);
  }

  function applyDraftToReport(nextDraft: ReportForm) {
    writeStoredDraft(nextDraft);
    if (pathname === "/report") {
      window.dispatchEvent(new CustomEvent(HILI_APPLY_EVENT, { detail: nextDraft }));
      return;
    }
    router.push("/report");
  }

  async function openSavedReport(reportId: string, asCopy: boolean) {
    const res = await fetch(`/api/reports/${encodeURIComponent(reportId)}`);
    const json = (await res.json().catch(() => null)) as {
      report?: { id: string };
      error?: string;
    } | null;
    if (!res.ok || !json?.report) {
      throw new Error(json?.error || "לא ניתן לפתוח את הדוח השמור.");
    }
    if (pathname === "/report") {
      window.dispatchEvent(
        new CustomEvent(HILI_OPEN_EVENT, {
          detail: { id: json.report.id, asCopy },
        })
      );
      return;
    }
    router.push(
      asCopy
        ? `/report?from=${encodeURIComponent(json.report.id)}`
        : `/report?id=${encodeURIComponent(json.report.id)}`
    );
  }

  function startNewReport() {
    if (pathname === "/report") {
      window.dispatchEvent(new Event(HILI_NEW_EVENT));
      return;
    }
    markStartNewReport();
    goToReport("/report");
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
          draft: mergeReportForm(readStoredForm(), draft),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "הילי לא הצליחה לענות כרגע.");
      setMessages([...nextMessages, { role: "assistant", content: json.reply }]);
      if (json.draft) setDraft(json.draft as ReportForm);
      setReadyForForm(Boolean(json.readyForForm));
      setMissing(
        Array.isArray(json.missing)
          ? json.missing.filter((item: unknown) => typeof item === "string").slice(0, 4)
          : []
      );
      if (json.usage) setUsage(json.usage);
      if (Array.isArray(json.matches)) setMatches(json.matches as ReportMatch[]);
      if (json.startNew) {
        startNewReport();
        if (json.draft) applyDraftToReport(json.draft as ReportForm);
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

  const panelId = useMemo(() => "hili-assistant-panel", []);

  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex justify-start p-4 sm:p-5">
      <div className="pointer-events-auto flex w-full max-w-sm flex-col items-start gap-3">
        {open ? (
          <section
            id={panelId}
            role="dialog"
            aria-modal="false"
            aria-labelledby="hili-assistant-title"
            className="flex max-h-[min(36rem,calc(100vh-7rem))] w-full flex-col overflow-hidden rounded-3xl border border-violet-100 bg-white shadow-2xl shadow-violet-900/20"
          >
            <header className="flex items-center gap-3 border-b border-violet-100 bg-violet-50 px-4 py-3">
              <HiliAvatar size={44} />
              <div className="min-w-0 flex-1">
                <h2 id="hili-assistant-title" className="text-base font-extrabold text-slate-900">
                  הילי העוזרת האישית
                </h2>
                <p className="text-xs text-slate-600">אפשר למלא את כל הדוח מהשיחה, לכתוב או להקליט.</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full px-3 py-1 text-sm font-semibold text-violet-800 hover:bg-white"
              >
                סגירה
              </button>
            </header>
            <div className="space-y-3 overflow-y-auto p-4">
              {usage ? (
                <p className="rounded-xl bg-violet-50 px-3 py-2 text-xs text-slate-700">
                  נשארו {usage.reportsRemaining} מתוך {usage.reportsLimit} דוחות עם הילי החודש.
                </p>
              ) : null}
              {available === null ? (
                <p role="status" className="text-sm font-semibold text-slate-700">
                  טעינה
                </p>
              ) : available === false ? (
                <p role="status" className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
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
                        inputMode === "type" ? "bg-violet-800 text-white" : "bg-violet-50 text-violet-800"
                      }`}
                    >
                      כתיבה
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputMode("record")}
                      className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                        inputMode === "record" ? "bg-violet-800 text-white" : "bg-violet-50 text-violet-800"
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
                      className="rounded-xl bg-violet-50 px-4 py-2 text-sm font-semibold text-violet-800 disabled:opacity-60"
                    >
                      דוח חדש
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSend("הציגי את הדוחות האחרונים")}
                      disabled={busy}
                      className="rounded-xl bg-violet-50 px-4 py-2 text-sm font-semibold text-violet-800 disabled:opacity-60"
                    >
                      חיפוש דוח שמור
                    </button>
                  </div>
                  <div className="max-h-48 space-y-2 overflow-y-auto rounded-xl bg-slate-50 p-3">
                    {messages.length === 0 ? (
                      <p className="text-sm text-slate-600">
                        שלום, כאן הילי. אפשר לתאר ביקור במילים שלכם, ואני אמלא את הדוח. אפשר גם לבקש דוח חדש או לחפש דוח שמור.
                      </p>
                    ) : (
                      messages.map((message, index) => (
                        <p
                          key={`${message.role}-${index}`}
                          className={`rounded-xl px-3 py-2 text-sm ${
                            message.role === "user"
                              ? "bg-violet-100 text-slate-900"
                              : "bg-white text-slate-800"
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
                          ref={inputRef}
                          value={text}
                          onChange={(e) => setText(e.target.value)}
                          rows={3}
                          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900"
                          placeholder="אפשר לתאר את הביקור, לבקש דוח חדש, או לחפש דוח שמור"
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
                  {draft.kindergartenName.trim() || readyForForm ? (
                    <div className="space-y-2 rounded-xl bg-violet-50 p-3">
                      <p className="text-sm font-semibold text-slate-800">מה כבר מולא בטיוטה</p>
                      {draft.kindergartenName.trim() ? (
                        <p className="text-sm text-slate-700">מעון: {draft.kindergartenName}</p>
                      ) : null}
                      {draft.reportDate.trim() ? (
                        <p className="text-sm text-slate-700">תאריך: {draft.reportDate}</p>
                      ) : null}
                      {draft.instructorName.trim() ? (
                        <p className="text-sm text-slate-700">
                          מדריכה או מדריך: {draft.instructorName}
                        </p>
                      ) : null}
                      {missing.length ? (
                        <p className="text-sm text-slate-700">
                          עוד אפשר להשלים: {missing.join(", ")}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                  {readyForForm ? (
                    <div className="space-y-3 rounded-xl bg-emerald-50 p-3">
                      <p className="text-sm font-semibold text-slate-800">
                        זו טיוטה. צריך לבדוק ולאשר בטופס לפני הפקת PDF.
                      </p>
                      {brandLogo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={brandLogo}
                          alt="הלוגו האישי בטיוטה"
                          className="h-12 w-auto max-w-full object-contain"
                        />
                      ) : null}
                      <button
                        type="button"
                        onClick={() => applyDraftToReport(mergeReportForm(readStoredForm(), draft))}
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
                <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800">
                  {error}
                </p>
              ) : null}
            </div>
          </section>
        ) : null}
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={open ? "סגירת השיחה עם הילי" : "פתיחת השיחה עם הילי"}
          className="flex items-center gap-2 rounded-full bg-white p-1.5 shadow-xl shadow-violet-900/20 ring-2 ring-violet-200"
        >
          <HiliAvatar size={56} />
          <span className="pe-3 text-sm font-extrabold text-violet-900">הילי</span>
        </button>
      </div>
    </div>
  );
}
