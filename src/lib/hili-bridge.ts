import { emptyReportForm, type ReportForm } from "@/lib/report-form";

export const HILI_DRAFT_KEY = "hili-draft";
export const HILI_START_NEW_KEY = "hili-start-new";
export const HILI_FORM_KEY = "hili-current-form";
export const HILI_CHAT_KEY = "hili-chat-state";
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

export function readStoredChat(): {
  sessionId: string;
  messages: HiliChatMessage[];
  consent: boolean;
} | null {
  if (!canUseSession()) return null;
  try {
    const raw = sessionStorage.getItem(HILI_CHAT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as {
      sessionId: string;
      messages: HiliChatMessage[];
      consent: boolean;
    };
  } catch {
    return null;
  }
}

export function writeStoredChat(state: {
  sessionId: string;
  messages: HiliChatMessage[];
  consent: boolean;
}) {
  if (!canUseSession()) return;
  sessionStorage.setItem(HILI_CHAT_KEY, JSON.stringify(state));
}
