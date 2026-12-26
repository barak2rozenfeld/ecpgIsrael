import type { HiliChange } from "@/lib/hili-changes";
import type { ReportForm } from "@/lib/report-form";

/**
 * The link between Hili's chat and the report screen.
 *
 * The open report is shared in memory only, and disappears when the screen
 * closes. What is kept in sessionStorage carries the user id, and is ignored
 * and removed when another user is signed in.
 */

export type HiliChatMessage = {
  role: "user" | "assistant";
  content: string;
};

/* ---------- The report that is open right now ---------- */

export type LiveReport = { docId: string; form: ReportForm };

let liveReport: LiveReport | null = null;

export function getLiveReport() {
  return liveReport;
}

export function publishLiveReport(next: LiveReport | null) {
  liveReport = next;
}

/* ---------- One action that waits for the report screen ---------- */

export type HiliHandoff =
  | { kind: "new" }
  | { kind: "open"; id: string; asCopy: boolean }
  | { kind: "apply"; docId: string; isNew: boolean; changes: HiliChange[] };

export const HILI_HANDOFF_EVENT = "hili:handoff";
const HANDOFF_KEY = "hili-handoff";
const CHAT_KEY = "hili-chat";
const OPEN_KEY = "hili-chat-open";

function readOwned<T>(key: string, userId: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { userId?: string; value?: T } | null;
    if (parsed?.userId === userId && parsed.value !== undefined) return parsed.value;
    sessionStorage.removeItem(key);
    return null;
  } catch {
    return null;
  }
}

function writeOwned(key: string, userId: string, value: unknown) {
  if (typeof window === "undefined" || !userId) return;
  try {
    sessionStorage.setItem(key, JSON.stringify({ userId, value }));
  } catch {
    /* storage is full or blocked */
  }
}

/** Keep the action for the report screen, which may still have to open. */
export function storeHandoff(userId: string, handoff: HiliHandoff) {
  writeOwned(HANDOFF_KEY, userId, handoff);
}

export function sendHandoff(userId: string, handoff: HiliHandoff) {
  storeHandoff(userId, handoff);
  window.dispatchEvent(new Event(HILI_HANDOFF_EVENT));
}

export function takeHandoff(userId: string): HiliHandoff | null {
  const handoff = readOwned<HiliHandoff>(HANDOFF_KEY, userId);
  if (handoff) sessionStorage.removeItem(HANDOFF_KEY);
  return handoff;
}

/* ---------- The conversation ---------- */

/** Suggested text that was not moved to the form yet, and its own report. */
export type HiliPending = {
  docId: string;
  isNew: boolean;
  /** How the report looked before these changes. */
  base: ReportForm;
  changes: HiliChange[];
};

export type HiliStoredChat = {
  sessionId: string;
  messages: HiliChatMessage[];
  /** Messages before this index belong to an earlier report. */
  contextStart: number;
  current: HiliPending;
  /** Pending text of other reports, waiting for the user to decide. */
  parked: HiliPending[];
  /** Field text that Hili wrote and the user moved to the form. */
  suggested: Record<string, string>;
  missing: string[];
};

export function readStoredChat(userId: string): HiliStoredChat | null {
  const chat = readOwned<HiliStoredChat>(CHAT_KEY, userId);
  if (
    !chat ||
    typeof chat.sessionId !== "string" ||
    !Array.isArray(chat.messages) ||
    !chat.current?.docId ||
    !Array.isArray(chat.current.changes) ||
    !Array.isArray(chat.parked)
  ) {
    return null;
  }
  return chat;
}

export function writeStoredChat(userId: string, chat: HiliStoredChat) {
  writeOwned(CHAT_KEY, userId, chat);
}

export function readStoredChatOpen(userId: string) {
  return readOwned<boolean>(OPEN_KEY, userId) === true;
}

export function writeStoredChatOpen(userId: string, open: boolean) {
  writeOwned(OPEN_KEY, userId, open);
}
