"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import HiliAvatar from "@/components/HiliAvatar";
import HiliNotice from "@/components/HiliNotice";
import HiliReportActions from "@/components/HiliReportActions";
import { PartRecorder, type AudioPart } from "@/lib/hili-recorder";
import {
  getLiveReport,
  parseDelivery,
  readStoredChat,
  readStoredChatOpen,
  sendHandoff,
  storeHandoff,
  writeStoredChat,
  writeStoredChatOpen,
  type HiliChatMessage,
  type HiliDelivery,
  type HiliHandoff,
  type HiliPending,
  type HiliStoredChat,
} from "@/lib/hili-bridge";
import {
  HILI_MAX_MESSAGE_CHARS,
  applyChanges,
  dropEchoes,
  isBlankReport,
  rebaseChanges,
  type HiliChange,
} from "@/lib/hili-changes";
import { purgeLocalDrafts } from "@/lib/local-drafts";
import { emptyReportForm } from "@/lib/report-form";
import { registerUnsavedWork } from "@/lib/unsaved-work";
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
  excerpt?: string;
};

type PickMode = "open" | "copy" | "visit" | "export";
type Delivery = { report: ReportMatch; delivery: HiliDelivery; email: string; fromForm?: boolean };

const chipCls =
  "rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-violet-800 ring-1 ring-violet-100 disabled:opacity-60";

const clock = () => Date.now();

/** Suggestions for a report that does not exist yet. */
function freshPending(): HiliPending {
  return { docId: crypto.randomUUID(), isNew: true, base: emptyReportForm(), changes: [] };
}

function freshChat(): HiliStoredChat {
  return {
    sessionId: crypto.randomUUID(),
    messages: [],
    contextStart: 0,
    current: freshPending(),
    parked: [],
    suggested: {},
    missing: [],
  };
}

/** The report as it will look after the suggestions. The open form comes first. */
function draftOf(pending: HiliPending) {
  const live = getLiveReport();
  const form = live?.docId === pending.docId ? live.form : pending.base;
  return applyChanges(form, rebaseChanges(form, pending.base, pending.changes));
}

/** Keep suggestions of another report aside, so they are never mixed or lost. */
function park(chat: HiliStoredChat) {
  return chat.current.changes.length
    ? [...chat.parked, { ...chat.current, base: { ...chat.current.base } }].slice(-5)
    : chat.parked;
}

function audioFileName(type: string) {
  if (type.includes("mp4")) return "hili-audio.mp4";
  if (type.includes("ogg")) return "hili-audio.ogg";
  if (type.includes("wav")) return "hili-audio.wav";
  return "hili-audio.webm";
}

function readNotice(userId: string, claude: boolean) {
  try {
    return localStorage.getItem(`hili-notice:${userId}${claude ? ":anthropic" : ""}`) === "1";
  } catch {
    return false;
  }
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

export default function HiliAssistant({ claude = false }: { claude?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [brandLogo, setBrandLogo] = useState<string | null>(null);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [unavailableReason, setUnavailableReason] = useState<string | null>(null);
  const [usage, setUsage] = useState<HiliUsage | null>(null);
  const [text, setText] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [chat, setChat] = useState<HiliStoredChat>(freshChat);
  const [matches, setMatches] = useState<ReportMatch[]>([]);
  const [pick, setPick] = useState<PickMode>("open");
  const [wanted, setWanted] = useState<{ delivery: HiliDelivery; email: string }>({ delivery: "any", email: "" });
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("חשיבה");
  const [error, setError] = useState("");
  const [kindergartenStatus, setKindergartenStatus] = useState<
    "existing" | "new" | "similar" | null
  >(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [noticeAccepted, setNoticeAccepted] = useState(false);
  /** A recording that was not fully transcribed yet. It is kept for a retry. */
  const [pendingAudio, setPendingAudio] = useState(false);
  /** Some parts of the pending recording already have text. */
  const [partialReady, setPartialReady] = useState(false);
  const pendingRef = useRef<{ parts: AudioPart[]; texts: string[] } | null>(null);
  const recorderRef = useRef<PartRecorder | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const threadRef = useRef<HTMLDivElement | null>(null);
  const userIdRef = useRef<string | null>(null);
  const chatRef = useRef(chat);
  const activeRef = useRef(false);
  /** The panel was opened by a click, so the focus should move into it. */
  const focusPanelRef = useRef(false);
  const onReport = pathname === "/report" || pathname.startsWith("/report/");

  const { messages, current, parked, missing } = chat;

  /** All the parts of the conversation change together, in one step. */
  function updateChat(patch: Partial<HiliStoredChat>) {
    chatRef.current = { ...chatRef.current, ...patch };
    setChat(chatRef.current);
  }

  useEffect(() => {
    if (userId) writeStoredChat(userId, chat);
  }, [userId, chat]);

  useEffect(() => {
    if (userId) writeStoredChatOpen(userId, open);
  }, [userId, open]);

  useEffect(() => {
    activeRef.current = busy || recording || pendingAudio || Boolean(text.trim());
  }, [busy, recording, pendingAudio, text]);

  function stopTracks() {
    recorderRef.current?.release();
    if (timerRef.current) window.clearInterval(timerRef.current);
  }

  function dropPendingAudio() {
    pendingRef.current = null;
    setPendingAudio(false);
    setPartialReady(false);
  }

  /** When the rest cannot be transcribed, what was transcribed is not lost. */
  function takeTranscribed() {
    const transcript = pendingRef.current?.texts.filter(Boolean).join(" ") ?? "";
    dropPendingAudio();
    setError("");
    setText((typed) => [typed.trim(), transcript].filter(Boolean).join("\n"));
    inputRef.current?.focus();
  }

  useEffect(
    () =>
      registerUnsavedWork({
        isActive: () => activeRef.current,
        flush: async () =>
          !activeRef.current &&
          !chatRef.current.current.changes.length &&
          !chatRef.current.parked.length,
        survivesReload: () => !activeRef.current,
      }),
    []
  );

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    let cancelled = false;

    /** The conversation belongs to one user. Another user never sees it. */
    function switchUser(nextUserId: string | null) {
      if (userIdRef.current === nextUserId) return;
      const hadUser = userIdRef.current !== null;
      userIdRef.current = nextUserId;
      const stored = nextUserId ? readStoredChat(nextUserId) : null;
      chatRef.current = stored ?? freshChat();
      setChat(chatRef.current);
      setUserId(nextUserId);
      setOpen(nextUserId ? readStoredChatOpen(nextUserId) : false);
      setNoticeAccepted(nextUserId ? readNotice(nextUserId, claude) : false);
      if (nextUserId) purgeLocalDrafts(nextUserId);
      if (!hadUser) return;
      setText("");
      setMatches([]);
      setDelivery(null);
      setError("");
      setKindergartenStatus(null);
      setUsage(null);
      setBusy(false);
      setRecording(false);
      stopTracks();
      recorderRef.current = null;
      dropPendingAudio();
    }

    async function syncAccess() {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (cancelled) return;
      if (!user) {
        // A lost connection is not a sign-out.
        if (userError && userError.name !== "AuthSessionMissingError") return;
        switchUser(null);
        setVisible(false);
        return;
      }
      switchUser(user.id);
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
    const onVisible = () => {
      if (document.visibilityState === "visible") syncAccess().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      data.subscription.unsubscribe();
    };
  }, [claude]);

  useEffect(() => {
    // One failed check does not close Hili until the page is loaded again.
    if (!visible || (available !== null && (available || !open))) return;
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
    // Checked on load, and again on every opening while Hili is not available.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, open]);

  useEffect(() => {
    if (!open || !focusPanelRef.current) return;
    // Before the first use the notice is shown instead of the text box.
    const target = inputRef.current ?? document.getElementById("hili-notice-accept");
    if (!target) return;
    focusPanelRef.current = false;
    target.focus();
  }, [open, available, noticeAccepted]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      // Escape inside the email window closes only that window.
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
      setOpen(false);
      toggleRef.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight });
  }, [messages, busy, matches, delivery, recording, open]);

  useEffect(() => {
    return () => stopTracks();
  }, []);

  function acceptNotice() {
    setNoticeAccepted(true);
    try {
      localStorage.setItem(`hili-notice:${userIdRef.current}${claude ? ":anthropic" : ""}`, "1");
    } catch {
      /* the notice is shown again next time */
    }
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }

  function revealChat() {
    setOpen(true);
  }

  /** Let the report screen do one action, and open that screen if needed. */
  function handOff(handoff: HiliHandoff) {
    const owner = userIdRef.current;
    if (!owner) return;
    revealChat();
    if (pathname === "/report") {
      sendHandoff(owner, handoff);
      return;
    }
    storeHandoff(owner, handoff);
    router.push("/report");
  }

  /** Move suggestions to the form of the report they were written for. */
  function moveToForm(pending: HiliPending) {
    const state = chatRef.current;
    const isCurrent = state.current === pending;
    const live = getLiveReport();
    const changes =
      live?.docId === pending.docId
        ? rebaseChanges(live.form, pending.base, pending.changes)
        : pending.changes;
    const draft = draftOf(pending);
    const suggested: Record<string, string> = isCurrent ? { ...state.suggested } : {};
    for (const { field } of pending.changes) suggested[field] = draft[field];
    updateChat({
      parked: (isCurrent ? state.parked : park(state)).filter((item) => item !== pending),
      current: { docId: pending.docId, isNew: false, base: draft, changes: [] },
      contextStart: isCurrent ? state.contextStart : state.messages.length,
      suggested,
      missing: [],
    });
    setDelivery({
      report: {
        id: pending.docId,
        kindergartenName: draft.kindergartenName,
        instructorName: draft.instructorName,
        reportDate: draft.reportDate,
      },
      ...wanted,
      fromForm: true,
    });
    handOff({
      kind: "apply",
      docId: pending.docId,
      isNew: pending.isNew,
      changes,
    });
  }

  function openSavedReport(reportId: string, how: "open" | "copy" | "visit") {
    const state = chatRef.current;
    updateChat({
      parked: park(state),
      current: freshPending(),
      contextStart: state.messages.length,
      suggested: {},
      missing: [],
    });
    setMatches([]);
    if (how !== "open") setDelivery(null);
    if (pathname === "/report") {
      handOff(how === "visit" ? { kind: "visit", id: reportId } : { kind: "open", id: reportId, asCopy: how === "copy" });
      return;
    }
    revealChat();
    const param = how === "visit" ? "visit" : how === "copy" ? "from" : "id";
    router.push(`/report?${param}=${encodeURIComponent(reportId)}`);
  }

  function chooseMatch(report: ReportMatch) {
    setError("");
    if (pick === "export") {
      setMatches([]);
      setDelivery({ report, ...wanted });
      return;
    }
    setDelivery(pick === "open" ? { report, delivery: "any", email: "" } : null);
    openSavedReport(report.id, pick);
  }

  function startNewReport() {
    if (busy || recording) return;
    const state = chatRef.current;
    const nextMessages: HiliChatMessage[] = [
      ...state.messages,
      { role: "user", content: "דוח חדש" },
      {
        role: "assistant",
        content: "נפתח דוח חדש וריק. אפשר לתאר את הביקור, ואני אשייך כל חלק לשדה המתאים.",
      },
    ];
    updateChat({
      messages: nextMessages,
      contextStart: nextMessages.length,
      parked: park(state),
      current: freshPending(),
      suggested: {},
      missing: [],
    });
    setMatches([]);
    setDelivery(null);
    setError("");
    setKindergartenStatus(null);
    handOff({ kind: "new" });
  }

  function startFreshSession() {
    if (
      (chatRef.current.current.changes.length ||
        chatRef.current.parked.length ||
        pendingRef.current) &&
      !window.confirm(
        "יש טיוטה או הקלטה שעדיין לא הועברו לטופס. לנקות את השיחה ולמחוק אותן?"
      )
    ) {
      return;
    }
    if (recording) void finishRecording(true);
    dropPendingAudio();
    chatRef.current = freshChat();
    setChat(chatRef.current);
    setMatches([]);
    setDelivery(null);
    setText("");
    setError("");
    setKindergartenStatus(null);
    setBusy(false);
    setBusyLabel("חשיבה");
    revealChat();
    inputRef.current?.focus();
  }

  /**
   * Decide which report the next message is about. Suggestions that were not
   * moved yet keep their own report. Otherwise it is the report on the screen,
   * and messages about an earlier report are not sent again.
   */
  function followOpenReport() {
    const state = chatRef.current;
    const live = getLiveReport();
    let next = state.current;
    let moved = false;
    if (!next.changes.length) {
      if (live && live.docId !== next.docId) {
        next = { docId: live.docId, isNew: false, base: live.form, changes: [] };
        moved = true;
      } else if (!live && !isBlankReport(next.base)) {
        next = freshPending();
        moved = true;
      }
    }
    if (live?.docId === next.docId) {
      next = {
        ...next,
        base: live.form,
        changes: rebaseChanges(live.form, next.base, next.changes),
      };
    }
    updateChat({
      current: next,
      ...(moved ? { contextStart: state.messages.length, suggested: {}, missing: [] } : {}),
    });
  }

  /** A message that was not sent goes back to the box. A transcript never replaces what was typed. */
  function giveBack(content: string, spoken: boolean) {
    setText((typed) => {
      if (!typed.trim()) return content;
      return spoken ? `${typed.trim()}\n${content}` : typed;
    });
  }

  async function sendChat(content: string, spoken = false) {
    if (content.length > HILI_MAX_MESSAGE_CHARS) {
      giveBack(content, spoken);
      setError("ההודעה ארוכה מדי. אפשר לחלק אותה לשתי הודעות, למשל לפי כיתות.");
      setBusy(false);
      return;
    }
    followOpenReport();
    const before = chatRef.current;
    const draft = draftOf(before.current);
    const userIndex = before.messages.length;
    const nextMessages: HiliChatMessage[] = [...before.messages, { role: "user", content }];
    updateChat({ messages: nextMessages });
    setBusy(true);
    setBusyLabel("חשיבה");
    setError("");
    const shown = matches.length ? matches.map((item) => item.id) : delivery ? [delivery.report.id] : [];
    setMatches([]);
    setDelivery(null);
    revealChat();
    const isStale = () => chatRef.current.sessionId !== before.sessionId;
    const nextDocId = crypto.randomUUID();
    try {
      const res = await fetch("/api/hili/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: before.sessionId,
          docId: before.current.docId,
          nextDocId,
          messages: nextMessages.slice(before.contextStart),
          draft,
          shown,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (isStale()) return;
      if (!res.ok) throw new Error(json.error || "הילי לא הצליחה לענות כרגע.");

      const state = chatRef.current;
      const changes: HiliChange[] = Array.isArray(json.changes) ? json.changes : [];
      const answered: Partial<HiliStoredChat> = {
        messages: [
          ...nextMessages,
          {
            role: "assistant",
            content:
              json.delivery?.target === "current" && state.current.changes.length
                ? "הטיוטה עדיין לא הועברה לטופס. קודם עוברים לטופס, בודקים ומאשרים, ואז אפשר להוריד או לשלוח."
                : String(json.reply ?? ""),
          },
        ],
        missing: Array.isArray(json.missing)
          ? json.missing.filter((item: unknown) => typeof item === "string").slice(0, 4)
          : [],
      };
      if (json.startNew) {
        updateChat({
          ...answered,
          parked: park(state),
          current: { ...freshPending(), docId: nextDocId, changes },
          contextStart: userIndex,
          suggested: {},
        });
      } else {
        updateChat({
          ...answered,
          current: {
            ...state.current,
            changes: [
              ...state.current.changes,
              ...dropEchoes(draft, state.suggested, changes, content),
            ],
          },
        });
      }
      setKindergartenStatus(
        json.kindergartenStatus === "existing" ||
          json.kindergartenStatus === "new" ||
          json.kindergartenStatus === "similar"
          ? json.kindergartenStatus
          : null
      );
      if (json.usage) setUsage(json.usage);
      setPick(
        json.pick === "copy" || json.pick === "visit" || json.pick === "export"
          ? json.pick
          : json.asCopy
            ? "copy"
            : "open"
      );
      if (Array.isArray(json.matches)) setMatches(json.matches as ReportMatch[]);
      const asked = {
        delivery: parseDelivery(json.delivery?.delivery),
        email: typeof json.delivery?.email === "string" ? json.delivery.email : "",
      };
      setWanted(asked);
      if (json.delivery?.target === "saved" && typeof json.delivery.report?.id === "string") {
        setDelivery({ report: json.delivery.report as ReportMatch, ...asked });
      } else if (json.delivery?.target === "current" && !chatRef.current.current.changes.length) {
        setDelivery({
          report: {
            id: before.current.docId,
            kindergartenName: draft.kindergartenName,
            instructorName: draft.instructorName,
            reportDate: draft.reportDate,
          },
          ...asked,
          fromForm: true,
        });
      }
      if (json.openNow) {
        if (changes.length) moveToForm(chatRef.current.current);
        else handOff({ kind: "new" });
      }
      const openedId =
        json.openedReport && typeof json.openedReport.id === "string"
          ? json.openedReport.id
          : "";
      if (openedId) {
        const how = json.newVisit ? "visit" : json.asCopy ? "copy" : "open";
        if (how === "open") {
          setDelivery({
            report: {
              id: openedId,
              kindergartenName: String(json.openedReport.kindergarten_name ?? ""),
              instructorName: String(json.openedReport.instructor_name ?? ""),
              reportDate: String(json.openedReport.report_date ?? ""),
            },
            delivery: "any",
            email: "",
          });
        }
        openSavedReport(openedId, how);
      }
    } catch (err) {
      if (isStale()) return;
      // Give the text back, so nothing has to be typed or recorded again.
      updateChat({ messages: chatRef.current.messages.slice(0, userIndex) });
      giveBack(content, spoken);
      setError(
        err instanceof TypeError
          ? "אין חיבור להילי כרגע. הטקסט נשאר בתיבת הכתיבה, ואפשר לשלוח שוב."
          : (err as Error).message
      );
    } finally {
      if (!isStale()) setBusy(false);
    }
  }

  async function handleSend(preset?: string) {
    const content = (preset ?? text).trim();
    if (!content || busy || recording || !userId || !noticeAccepted) return;
    if (!preset) setText("");
    await sendChat(content);
    // The send button was disabled while waiting, so the focus is put back.
    if (document.activeElement === document.body) inputRef.current?.focus();
  }

  async function startRecording() {
    setError("");
    if (busy || recording || pendingRef.current || !noticeAccepted) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("ההקלטה אינה זמינה בדפדפן הזה. אפשר לכתוב את ההודעה.");
      return;
    }
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      recorderRef.current = new PartRecorder(stream, () => {
        if (!recorderRef.current) return;
        void finishRecording(false, "ההקלטה נעצרה, כי המיקרופון נותק או שהתקבלה שיחה. מה שהוקלט עד אז נשמר.");
      });
      startedAtRef.current = clock();
      setSeconds(0);
      setRecording(true);
      revealChat();
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setSeconds(elapsed);
        if (elapsed >= 8 * 60) {
          void finishRecording(false);
          return;
        }
        try {
          recorderRef.current?.tick();
        } catch {
          void finishRecording(false, "ההקלטה נעצרה בגלל תקלה במיקרופון. מה שהוקלט עד אז נשמר.");
        }
      }, 250);
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      setError("לא ניתן לגשת למיקרופון. אפשר לכתוב את ההודעה.");
    }
  }

  async function finishRecording(cancelled: boolean, interruption = "") {
    const recorder = recorderRef.current;
    if (!recorder) return;
    recorderRef.current = null;
    setRecording(false);
    if (timerRef.current) window.clearInterval(timerRef.current);
    const { sessionId } = chatRef.current;
    const parts = await recorder.stop();
    if (cancelled || chatRef.current.sessionId !== sessionId) return;
    pendingRef.current = { parts, texts: [] };
    setPendingAudio(true);
    revealChat();
    await transcribePending();
    // Shown at the end, so the progress messages do not hide it.
    if (interruption && chatRef.current.sessionId === sessionId) {
      setError((current) => [interruption, current].filter(Boolean).join(" "));
    }
  }

  /** The report the next message is about, as followOpenReport will decide it. */
  function targetDocId() {
    const state = chatRef.current;
    const live = getLiveReport();
    return state.current.changes.length || !live ? state.current.docId : live.docId;
  }

  /** Send the parts one after the other. What was not sent stays for a retry. */
  async function transcribePending() {
    const pending = pendingRef.current;
    if (!pending) return;
    const { sessionId } = chatRef.current;
    const isStale = () =>
      chatRef.current.sessionId !== sessionId || pendingRef.current !== pending;
    setBusy(true);
    setBusyLabel("תמלול");
    setError("");
    try {
      while (pending.parts.length) {
        const part = pending.parts[0];
        const payload = new FormData();
        payload.set("sessionId", sessionId);
        payload.set("docId", targetDocId());
        payload.set("durationSeconds", String(part.seconds));
        payload.set("audio", part.blob, audioFileName(part.blob.type || "audio/webm"));
        const res = await fetch("/api/hili/transcribe", { method: "POST", body: payload });
        const json = await res.json().catch(() => ({}));
        if (isStale()) return;
        if (!res.ok) {
          throw new Error(
            json.error || "התמלול נכשל. ההקלטה נשמרה כאן, ואפשר לנסות שוב."
          );
        }
        if (json.usage) setUsage(json.usage);
        pending.texts.push(String(json.text ?? "").trim());
        pending.parts.shift();
      }
      dropPendingAudio();
      const transcript = pending.texts.filter(Boolean).join(" ");
      if (!transcript) throw new Error("לא זוהה דיבור בהקלטה. אפשר לנסות שוב או לכתוב.");
      await sendChat(transcript, true);
    } catch (err) {
      if (chatRef.current.sessionId !== sessionId) return;
      setPartialReady(pendingRef.current === pending && pending.texts.some(Boolean));
      setError(
        err instanceof TypeError
          ? "אין חיבור כרגע. ההקלטה נשמרה כאן, ואפשר לנסות שוב."
          : (err as Error).message
      );
      setBusy(false);
    }
  }

  function onComposerSubmit(event: FormEvent) {
    event.preventDefault();
    void handleSend();
  }

  const panelId = useMemo(() => "hili-assistant-panel", []);
  // Announced by screen readers, so the running seconds are shown separately.
  const statusLabel = recording ? "הקלטה פעילה" : busy ? busyLabel : "אפשר לכתוב או להקליט";
  const secondsLabel = recording ? <span aria-hidden="true">: {seconds} שניות</span> : null;

  const draft = draftOf(current);
  const live = getLiveReport();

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
                ? "h-[min(32rem,calc(100dvh-8rem))]"
                : "h-[min(40rem,calc(100dvh-6.5rem))]"
            }`}
          >
            <header className="flex flex-wrap items-center gap-2 border-b border-violet-100 bg-gradient-to-l from-violet-50 to-white px-4 py-3">
              <HiliAvatar size={44} />
              <div className="min-w-0 flex-1">
                <h2 id="hili-assistant-title" className="text-base font-extrabold text-slate-900">
                  הילי
                </h2>
                <p className="truncate text-xs text-slate-600">
                  <span role="status">{statusLabel}</span>
                  {secondsLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  toggleRef.current?.focus();
                }}
                className="rounded-full px-2.5 py-1 text-sm font-semibold text-violet-800 hover:bg-violet-50"
              >
                סגירה
              </button>
            </header>

            <div ref={threadRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50/80 px-3 py-3">
              {usage ? (
                <p className="px-1 text-[11px] text-slate-500">
                  נשארו החודש {usage.reportsRemaining} מתוך {usage.reportsLimit} דוחות עם הילי, ו־
                  {Math.floor(usage.audioSecondsRemaining / 60)} מתוך {usage.audioMinutesLimit} דקות הקלטה.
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
                      onClick={startNewReport}
                      disabled={busy || recording}
                      className={chipCls}
                    >
                      דוח חדש
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSend("הציגי את הדוחות האחרונים")}
                      disabled={busy || recording || !noticeAccepted}
                      className={chipCls}
                    >
                      חיפוש דוח שמור
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSend("בחירת מעון קיים")}
                      disabled={busy || recording || !noticeAccepted}
                      className={chipCls}
                    >
                      מעון קיים
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSend("אני רוצה להוריד או לשלוח את הדוח")}
                      disabled={busy || recording || !noticeAccepted}
                      className={chipCls}
                    >
                      הורדה ושליחה
                    </button>
                  </div>

                  <div
                    role="log"
                    aria-live="polite"
                    aria-label="השיחה עם הילי"
                    className="space-y-3"
                  >
                  {messages.length === 0 ? (
                    <div className="flex items-end gap-2">
                      <HiliAvatar size={28} />
                      <p className="max-w-[85%] rounded-2xl rounded-es-md bg-white px-3 py-2 text-sm leading-6 text-slate-800 shadow-sm">
                        שלום, כאן הילי. אפשר לתאר ביקור במילים פשוטות, ואני אסיק מה נאמר ואיפה לשים כל חלק בדוח. אפשר גם לבקש דוחות שמורים, למשל ״הדוחות מהחודש שעבר״, או לבקש ״תשלחי את הדוח האחרון במייל״.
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
                          className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm leading-6 shadow-sm ${
                            message.role === "user"
                              ? "rounded-ee-md bg-violet-800 text-white"
                              : "rounded-es-md bg-white text-slate-800"
                          }`}
                        >
                          <span className="sr-only">
                            {message.role === "user" ? "ההודעה שנשלחה: " : "הילי: "}
                          </span>
                          {message.content}
                        </p>
                      </div>
                    ))
                  )}
                  </div>

                  {busy ? (
                    <div className="flex items-end gap-2" aria-hidden="true">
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
                            onClick={() => chooseMatch(report)}
                            className="block w-full rounded-2xl bg-white px-4 py-3 text-right ring-1 ring-slate-200 hover:bg-violet-50"
                          >
                            <span className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-slate-900">
                                {report.kindergartenName || "מעון בלי שם"}
                              </span>
                              <span className="shrink-0 text-sm text-slate-600">
                                {report.reportDate || "בלי תאריך"}
                              </span>
                            </span>
                            {report.excerpt ? (
                              <span className="mt-1 block text-xs leading-5 text-slate-600">{report.excerpt}</span>
                            ) : null}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {delivery ? (
                    <HiliReportActions
                      key={delivery.report.id}
                      reportId={delivery.report.id}
                      name={delivery.report.kindergartenName}
                      date={delivery.report.reportDate}
                      delivery={delivery.delivery}
                      email={delivery.email}
                      brandLogo={brandLogo}
                      fromForm={delivery.fromForm}
                      onOpen={() => openSavedReport(delivery.report.id, "open")}
                      onNewVisit={() => openSavedReport(delivery.report.id, "visit")}
                      onLeave={() => {
                        if (window.innerWidth < 1024) setOpen(false);
                      }}
                    />
                  ) : null}
                </>
              )}

              {/* Drafts stay reachable also when Hili is not available. */}
              <>
                  {current.changes.length ? (
                    <div className="space-y-3 rounded-2xl bg-emerald-50 p-3 ring-1 ring-emerald-100">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-slate-800">
                          טיוטה שעדיין לא הועברה לטופס
                        </p>
                        {live && live.docId !== current.docId ? (
                          <p className="text-sm text-slate-700">
                            הטיוטה שייכת לדוח נפרד. הדוח שפתוח עכשיו במסך לא ישתנה.
                          </p>
                        ) : null}
                        {draft.kindergartenName.trim() ? (
                          <p className="text-sm text-slate-700">
                            מעון: {draft.kindergartenName}
                            {kindergartenStatus === "existing"
                              ? " · מעון קיים בחשבון"
                              : kindergartenStatus
                                ? " · מעון חדש"
                                : ""}
                          </p>
                        ) : null}
                        {draft.kindergartenAddress?.trim() ? (
                          <p className="text-sm text-slate-700">כתובת: {draft.kindergartenAddress}</p>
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
                      <p className="text-sm font-semibold text-slate-800">
                        צריך לבדוק ולאשר בטופס לפני הורדה, שליחה או הדפסה.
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
                        onClick={() => moveToForm(current)}
                        disabled={busy || recording}
                        className="rounded-xl bg-emerald-800 px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
                      >
                        מעבר לטופס לבדיקה
                      </button>
                    </div>
                  ) : null}

                  {parked.map((item, index) => {
                    const name = draftOf(item).kindergartenName.trim() || "מעון בלי שם";
                    return (
                      <div
                        key={`${item.docId}-${index}`}
                        className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-violet-100"
                      >
                        <p className="text-sm font-semibold text-slate-800">
                          טיוטה קודמת שלא הועברה לטופס: {name}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => moveToForm(item)}
                            disabled={busy || recording}
                            className="rounded-xl bg-violet-800 px-3 py-2 text-sm font-bold text-white disabled:opacity-60"
                          >
                            מעבר לטופס של {name}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateChat({
                                parked: chatRef.current.parked.filter(
                                  (other) => other !== item
                                ),
                              })
                            }
                            className="px-2 py-2 text-sm font-semibold text-rose-800 underline-offset-2 hover:underline"
                          >
                            מחיקת הטיוטה
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </>
              {error ? (
                <p role="alert" className="rounded-2xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800">
                  {error}
                </p>
              ) : null}
            </div>

            {available && !noticeAccepted ? <HiliNotice claude={claude} onAccept={acceptNotice} /> : null}

            {available && noticeAccepted ? (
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
                  <p aria-hidden="true" className="mb-2 text-sm font-semibold text-violet-900">
                    {busyLabel}
                  </p>
                ) : (
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-[11px] text-slate-500">
                      מקליטים אחרי הביקור, בלי ילדים ברקע. השימוש בהילי כפוף לתנאי השימוש.
                    </p>
                    <button
                      type="button"
                      onClick={startFreshSession}
                      className="shrink-0 text-[11px] font-bold text-violet-700 underline-offset-2 hover:underline"
                    >
                      ניקוי שיחה
                    </button>
                  </div>
                )}
                {pendingAudio && !busy ? (
                  <div className="mb-2 rounded-2xl bg-amber-50 px-3 py-2">
                    <p className="text-sm font-semibold text-amber-900">
                      ההקלטה נשמרה כאן ועדיין לא תומללה.
                    </p>
                    <div className="mt-1 flex flex-wrap gap-x-4">
                      {partialReady ? (
                        <button
                          type="button"
                          onClick={takeTranscribed}
                          className="min-h-8 text-sm font-bold text-violet-800 underline underline-offset-2"
                        >
                          להעביר לתיבה את מה שתומלל, בלי ההמשך
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => void transcribePending()}
                        className="min-h-8 text-sm font-bold text-violet-800 underline underline-offset-2"
                      >
                        לנסות שוב
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          dropPendingAudio();
                          setError("");
                        }}
                        className="min-h-8 text-sm font-semibold text-rose-800 underline underline-offset-2"
                      >
                        מחיקת ההקלטה
                      </button>
                    </div>
                  </div>
                ) : null}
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
                    // Read-only and not disabled, so the focus stays in the box.
                    readOnly={busy || recording}
                    className="max-h-28 min-h-11 flex-1 resize-none rounded-2xl border border-slate-500 bg-slate-50 px-3 py-2.5 text-base text-slate-900 read-only:opacity-60 sm:text-sm"
                    placeholder="אפשר לכתוב, או ללחוץ על המיקרופון"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      recording ? void finishRecording(false) : void startRecording()
                    }
                    disabled={busy || pendingAudio}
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
          ref={toggleRef}
          type="button"
          onClick={() => {
            focusPanelRef.current = !open;
            setOpen(!open);
          }}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={`${open ? "סגירת השיחה עם הילי" : "פתיחת השיחה עם הילי"}${busy || recording ? `, ${statusLabel}` : ""}`}
          className="flex items-center gap-2 rounded-full bg-white p-1.5 shadow-xl shadow-violet-900/20 ring-2 ring-violet-200"
        >
          <HiliAvatar size={56} />
          <span className="pe-3 text-sm font-extrabold text-violet-900">
            {busy || recording ? statusLabel : "הילי"}
            {secondsLabel}
          </span>
        </button>
      </div>
    </div>
  );
}
