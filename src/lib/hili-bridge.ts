import { emptyReportForm, type ReportForm } from "@/lib/report-form";

export const HILI_DRAFT_KEY = "hili-draft";
export const HILI_START_NEW_KEY = "hili-start-new";
export const HILI_FORM_KEY = "hili-current-form";
export const HILI_CHAT_KEY = "hili-chat-state";
export const HILI_OPEN_CHAT_KEY = "hili-chat-open";
export const HILI_APPLY_EVENT = "hili:apply-draft";
export const HILI_OPEN_EVENT = "hili:open-report";
export const HILI_NEW_EVENT = "hili:new-report";

export type HiliChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type HiliOpenDetail = {
  id: string;
  asCopy: boolean;
};

function canUseSession() {
  return typeof window !== "undefined";
}

export function readStoredForm(): ReportForm {
  if (!canUseSession()) return emptyReportForm();
  try {
    const raw = sessionStorage.getItem(HILI_FORM_KEY);
    if (!raw) return emptyReportForm();
    const parsed = JSON.parse(raw) as ReportForm;
    return parsed && typeof parsed === "object" ? parsed : emptyReportForm();
  } catch {
    return emptyReportForm();
  }
}

export function writeStoredForm(form: ReportForm) {
  if (!canUseSession()) return;
  sessionStorage.setItem(HILI_FORM_KEY, JSON.stringify(form));
}

export function readStoredDraft(): ReportForm | null {
  if (!canUseSession()) return null;
  try {
    const raw = sessionStorage.getItem(HILI_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ReportForm;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function writeStoredDraft(draft: ReportForm) {
  if (!canUseSession()) return;
  sessionStorage.setItem(HILI_DRAFT_KEY, JSON.stringify(draft));
}

export function clearStoredDraft() {
  if (!canUseSession()) return;
  sessionStorage.removeItem(HILI_DRAFT_KEY);
}

export function markStartNewReport() {
  if (!canUseSession()) return;
  sessionStorage.setItem(HILI_START_NEW_KEY, "1");
}

export function consumeStartNewReport() {
  if (!canUseSession()) return false;
  const flagged = sessionStorage.getItem(HILI_START_NEW_KEY) === "1";
  sessionStorage.removeItem(HILI_START_NEW_KEY);
  return flagged;
}

export type HiliStoredChat = {
  sessionId: string;
  messages: HiliChatMessage[];
  draft?: ReportForm;
  readyForForm?: boolean;
  missing?: string[];
};

export function readStoredChat(): HiliStoredChat | null {
  if (!canUseSession()) return null;
  try {
    const raw = sessionStorage.getItem(HILI_CHAT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as HiliStoredChat;
    if (!parsed || typeof parsed.sessionId !== "string") return null;
    return {
      sessionId: parsed.sessionId,
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      draft: parsed.draft,
      readyForForm: Boolean(parsed.readyForForm),
      missing: Array.isArray(parsed.missing) ? parsed.missing : [],
    };
  } catch {
    return null;
  }
}

export function writeStoredChat(state: HiliStoredChat) {
  if (!canUseSession()) return;
  sessionStorage.setItem(HILI_CHAT_KEY, JSON.stringify(state));
}

export function clearStoredChat() {
  if (!canUseSession()) return;
  sessionStorage.removeItem(HILI_CHAT_KEY);
}

export function readStoredChatOpen() {
  if (!canUseSession()) return false;
  return sessionStorage.getItem(HILI_OPEN_CHAT_KEY) === "1";
}

export function writeStoredChatOpen(open: boolean) {
  if (!canUseSession()) return;
  sessionStorage.setItem(HILI_OPEN_CHAT_KEY, open ? "1" : "0");
}
