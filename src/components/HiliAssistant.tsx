"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import HiliAvatar from "@/components/HiliAvatar";
import {
  HILI_APPLY_EVENT,
  HILI_NEW_EVENT,
  HILI_OPEN_EVENT,
  clearStoredChat,
  clearStoredDraft,
  markStartNewReport,
  readStoredChat,
  readStoredChatOpen,
  readStoredForm,
  writeStoredChat,
  writeStoredChatOpen,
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

function pickRecorderOptions(): MediaRecorderOptions {
  const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  const mimeType = types.find((type) => MediaRecorder.isTypeSupported(type));
  return mimeType ? { mimeType, audioBitsPerSecond: 32000 } : { audioBitsPerSecond: 32000 };
}

function audioFileName(type: string) {
  if (type.includes("mp4")) return "hili-audio.mp4";
  if (type.includes("ogg")) return "hili-audio.ogg";
  if (type.includes("wav")) return "hili-audio.wav";
  return "hili-audio.webm";
}

function MicIcon({ recording }: { recording: boolean }) {
  if (recording) {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
        <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none">
      <rect x="9" y="3.5" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none">
      <path
        d="M19 12H7M11 6l-6 6 6 6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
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
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<HiliChatMessage[]>([]);
  const [draft, setDraft] = useState<ReportForm>(emptyReportForm());
  const [matches, setMatches] = useState<ReportMatch[]>([]);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("חשיבה");
  const [error, setError] = useState("");
  const [readyForForm, setReadyForForm] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const [kindergartenStatus, setKindergartenStatus] = useState<
    "existing" | "new" | "ambiguous" | null
  >(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [sessionId, setSessionId] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const threadRef = useRef<HTMLDivElement | null>(null);
  const messagesRef = useRef<HiliChatMessage[]>([]);
  const onReport = pathname === "/report" || pathname.startsWith("/report/");

  messagesRef.current = messages;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const stored = readStoredChat();
      if (stored?.sessionId) {
        setSessionId(stored.sessionId);
        setMessages(stored.messages);
        if (stored.draft) setDraft(stored.draft);
        setReadyForForm(Boolean(stored.readyForForm));
        setMissing(stored.missing ?? []);
      } else {
        setSessionId(newSessionId());
      }
      setOpen(readStoredChatOpen());
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydrated || !sessionId) return;
    writeStoredChat({
      sessionId,
      messages,
      draft,
      readyForForm,
      missing,
    });
  }, [hydrated, sessionId, messages, draft, readyForForm, missing]);

  useEffect(() => {
    if (!hydrated) return;
    writeStoredChatOpen(open);
  }, [hydrated, open]);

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
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight });
  }, [messages, busy, matches, recording, open]);

  useEffect(() => {
    return () => stopTracks();
  }, []);

  function stopTracks() {
    mediaRef.current?.stream.getTracks().forEach((track) => track.stop());
    if (timerRef.current) window.clearInterval(timerRef.current);
  }

  function revealChat() {
    setOpen(true);
  }

  function goToReport(path: string) {
    revealChat();
    if (pathname === "/report" || pathname.startsWith("/report?")) {
      return;
    }
    router.push(path);
  }

  function applyDraftToReport(nextDraft: ReportForm) {
    writeStoredDraft(nextDraft);
    revealChat();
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
    revealChat();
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
    revealChat();
    if (pathname === "/report") {
      window.dispatchEvent(new Event(HILI_NEW_EVENT));
      return;
    }
    markStartNewReport();
    goToReport("/report");
  }

  function startFreshSession() {
    if (recording) void finishRecording(true);
    clearStoredChat();
    clearStoredDraft();
    setSessionId(newSessionId());
    setMessages([]);
    setDraft(emptyReportForm());
    setMatches([]);
    setText("");
    setError("");
    setReadyForForm(false);
    setMissing([]);
    setKindergartenStatus(null);
    setBusy(false);
    setBusyLabel("חשיבה");
    revealChat();
    inputRef.current?.focus();
  }

  async function sendChat(content: string, existing?: HiliChatMessage[]) {
    const nextMessages = existing ?? [...messagesRef.current, { role: "user" as const, content }];
    if (!existing) setMessages(nextMessages);
    setBusy(true);
    setBusyLabel("חשיבה");
    setError("");
    setMatches([]);
    revealChat();
    try {
      const res = await fetch("/api/hili/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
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
      setKindergartenStatus(
        json.kindergartenStatus === "existing" ||
          json.kindergartenStatus === "new" ||
          json.kindergartenStatus === "ambiguous"
          ? json.kindergartenStatus
          : null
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
    if (!content || busy || recording || !sessionId) return;
    if (!preset) setText("");
    await sendChat(content);
  }

  async function startRecording() {
    setError("");
    if (busy || recording) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("ההקלטה אינה זמינה בדפדפן הזה. אפשר לכתוב את ההודעה.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      const recorder = new MediaRecorder(stream, pickRecorderOptions());
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.start(250);
      mediaRef.current = recorder;
      startedAtRef.current = Date.now();
      setSeconds(0);
      setRecording(true);
      revealChat();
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

    revealChat();
    setBusy(true);
    setBusyLabel("תמלול");
    try {
      const payload = new FormData();
      payload.set("sessionId", sessionId);
      payload.set("durationSeconds", String(durationSeconds));
      payload.set("audio", blob, audioFileName(blob.type || "audio/webm"));
      const res = await fetch("/api/hili/transcribe", { method: "POST", body: payload });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "התמלול נכשל.");
      if (json.usage) setUsage(json.usage);
      const transcript = String(json.text ?? "").trim();
      if (!transcript) throw new Error("לא זוהה דיבור בהקלטה. אפשר לנסות שוב או לכתוב.");
      const nextMessages = [...messagesRef.current, { role: "user" as const, content: transcript }];
      setMessages(nextMessages);
      await sendChat(transcript, nextMessages);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  function onComposerSubmit(event: FormEvent) {
    event.preventDefault();
    void handleSend();
  }

  const panelId = useMemo(() => "hili-assistant-panel", []);
  const statusLabel = recording
    ? `הקלטה פעילה: ${seconds} שניות`
    : busy
      ? busyLabel
      : "אפשר לכתוב או להקליט, כמו בכל עוזר אישי";

  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[90] flex justify-start p-3 sm:p-5">
      <div className="pointer-events-auto flex w-full max-w-[24.5rem] flex-col items-start gap-3">
        {open ? (
          <section
            id={panelId}
            role="dialog"
            aria-modal="false"
            aria-labelledby="hili-assistant-title"
            className={`flex w-full flex-col overflow-hidden rounded-[1.75rem] border border-violet-100 bg-white shadow-2xl shadow-violet-900/20 ${
              onReport
                ? "h-[min(32rem,calc(100vh-8rem))]"
                : "h-[min(40rem,calc(100vh-6.5rem))]"
            }`}
          >
            <header className="flex flex-wrap items-center gap-2 border-b border-violet-100 bg-gradient-to-l from-violet-50 to-white px-4 py-3">
              <HiliAvatar size={44} />
              <div className="min-w-0 flex-1">
                <h2 id="hili-assistant-title" className="text-base font-extrabold text-slate-900">
                  הילי
                </h2>
                <p className="truncate text-xs text-slate-600" role="status">
                  {statusLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={startFreshSession}
                className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-900 ring-1 ring-violet-200 hover:bg-violet-100"
              >
                ניקוי שיחה
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full px-2.5 py-1 text-sm font-semibold text-violet-800 hover:bg-violet-50"
              >
                סגירה
              </button>
            </header>

            <div ref={threadRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50/80 px-3 py-3">
              {usage ? (
                <p className="px-1 text-[11px] text-slate-500">
                  נשארו {usage.reportsRemaining} מתוך {usage.reportsLimit} דוחות עם הילי החודש.
                </p>
              ) : null}
              {available === null ? (
                <p role="status" className="px-1 text-sm font-semibold text-slate-700">
                  טעינה
                </p>
              ) : available === false ? (
                <p role="status" className="rounded-2xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
                  {unavailableReason === "provider_quota"
                    ? "הילי לא זמינה כרגע בגלל מכסת הספק. אפשר למלא את הדוח בטופס הידני."
                    : "הילי עדיין לא זמינה כרגע. אפשר למלא את הדוח בטופס הידני."}
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSend("אפשר להתחיל דוח חדש")}
                      disabled={busy || recording}
                      className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-violet-800 ring-1 ring-violet-100 disabled:opacity-60"
                    >
                      דוח חדש
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSend("הציגי את הדוחות האחרונים")}
                      disabled={busy || recording}
                      className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-violet-800 ring-1 ring-violet-100 disabled:opacity-60"
                    >
                      חיפוש דוח שמור
                    </button>
                  </div>

                  {messages.length === 0 ? (
                    <div className="flex items-end gap-2">
                      <HiliAvatar size={28} />
                      <p className="max-w-[85%] rounded-2xl rounded-es-md bg-white px-3 py-2 text-sm leading-6 text-slate-800 shadow-sm">
                        שלום, כאן הילי. אפשר לתאר ביקור במילים שלכם, ואני אסיק מה נאמר ואיפה לשים כל חלק בדוח.
                      </p>
                    </div>
                  ) : (
                    messages.map((message, index) => (
                      <div
                        key={`${message.role}-${index}`}
                        className={`flex items-end gap-2 ${
                          message.role === "user" ? "flex-row-reverse" : ""
                        }`}
                      >
                        {message.role === "assistant" ? <HiliAvatar size={28} /> : null}
                        <p
                          className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-6 shadow-sm ${
                            message.role === "user"
                              ? "rounded-ee-md bg-violet-800 text-white"
                              : "rounded-es-md bg-white text-slate-800"
                          }`}
                        >
                          {message.content}
                        </p>
                      </div>
                    ))
                  )}

                  {busy ? (
                    <div className="flex items-end gap-2" role="status" aria-live="polite">
                      <HiliAvatar size={28} />
                      <div className="rounded-2xl rounded-es-md bg-white px-3 py-2 shadow-sm">
                        <p className="mb-1 text-xs font-semibold text-violet-900">{busyLabel}</p>
                        <span className="flex items-center gap-1.5" aria-hidden="true">
                          <span className="hili-thinking-dot" />
                          <span className="hili-thinking-dot" />
                          <span className="hili-thinking-dot" />
                        </span>
                      </div>
                    </div>
                  ) : null}

                  {matches.length ? (
                    <ul className="space-y-2">
                      {matches.map((report) => (
                        <li key={report.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setBusy(true);
                              setBusyLabel("פתיחה");
                              setError("");
                              revealChat();
                              void openSavedReport(report.id, false)
                                .catch((err: Error) => setError(err.message))
                                .finally(() => setBusy(false));
                            }}
                            className="flex w-full items-center justify-between rounded-2xl bg-white px-4 py-3 text-right ring-1 ring-slate-200 hover:bg-violet-50"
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

                  {draft.kindergartenName.trim() || readyForForm ? (
                    <div className="space-y-1 rounded-2xl bg-white p-3 ring-1 ring-violet-100">
                      <p className="text-sm font-semibold text-slate-800">מה כבר מולא בטיוטה</p>
                      {draft.kindergartenName.trim() ? (
                        <p className="text-sm text-slate-700">
                          מעון: {draft.kindergartenName}
                          {kindergartenStatus === "existing"
                            ? " · מעון קיים בחשבון"
                            : kindergartenStatus === "new"
                              ? " · מעון חדש"
                              : ""}
                        </p>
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
                    <div className="space-y-3 rounded-2xl bg-emerald-50 p-3">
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
              {error ? (
                <p role="alert" className="rounded-2xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800">
                  {error}
                </p>
              ) : null}
            </div>

            {available ? (
              <form
                onSubmit={onComposerSubmit}
                className="border-t border-violet-100 bg-white px-3 py-3"
              >
                {recording ? (
                  <div className="mb-2 flex items-center justify-between rounded-2xl bg-rose-50 px-3 py-2">
                    <p className="text-sm font-semibold text-rose-800">
                      מקליטים עכשיו. עד 8 דקות, אחרי הביקור.
                    </p>
                    <button
                      type="button"
                      onClick={() => void finishRecording(true)}
                      className="text-sm font-semibold text-rose-800 underline-offset-2 hover:underline"
                    >
                      ביטול
                    </button>
                  </div>
                ) : busy ? (
                  <p role="status" className="mb-2 text-sm font-semibold text-violet-900">
                    {busyLabel}
                  </p>
                ) : (
                  <p className="mb-2 text-[11px] text-slate-500">
                    מקליטים אחרי הביקור, בלי ילדים ברקע. השימוש בהילי כפוף לתנאי השימוש.
                  </p>
                )}
                <div className="flex items-end gap-2">
                  <label className="sr-only" htmlFor="hili-message">
                    הודעה להילי
                  </label>
                  <textarea
                    id="hili-message"
                    ref={inputRef}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        void handleSend();
                      }
                    }}
                    rows={1}
                    disabled={busy || recording}
                    className="max-h-28 min-h-11 flex-1 resize-none rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 disabled:opacity-60"
                    placeholder="אפשר לכתוב, או ללחוץ על המיקרופון"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      recording ? void finishRecording(false) : void startRecording()
                    }
                    disabled={busy}
                    aria-pressed={recording}
                    aria-label={recording ? "סיום הקלטה ותמלול" : "התחלת הקלטה"}
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full disabled:opacity-60 ${
                      recording
                        ? "bg-rose-700 text-white"
                        : "bg-violet-50 text-violet-800 hover:bg-violet-100"
                    }`}
                  >
                    <MicIcon recording={recording} />
                  </button>
                  <button
                    type="submit"
                    disabled={busy || recording || !text.trim()}
                    aria-label="שליחה להילי"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-violet-800 text-white disabled:opacity-50"
                  >
                    <SendIcon />
                  </button>
                </div>
              </form>
            ) : null}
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
          <span className="pe-3 text-sm font-extrabold text-violet-900">
            {busy || recording ? statusLabel : "הילי"}
          </span>
        </button>
      </div>
    </div>
  );
}
