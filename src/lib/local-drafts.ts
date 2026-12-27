import type { ReportForm } from "@/lib/report-form";

/**
 * Unsaved report text kept in this browser, so a refresh, an idle logout, or a
 * lost connection does not erase it. Every draft belongs to one user and one
 * report, and is removed on sign-out, after a save, or after 24 hours.
 */
export type LocalDraft = {
  userId: string;
  docId: string;
  isNew: boolean;
  updatedAt: string | null;
  form: ReportForm;
  savedAt: number;
};

const PREFIX = "dh-draft:";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function draftKey(userId: string, docId: string) {
  return `${PREFIX}${userId}:${docId}`;
}

function readAll(): { key: string; draft: LocalDraft | null }[] {
  if (typeof window === "undefined") return [];
  try {
    const keys: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key?.startsWith(PREFIX)) keys.push(key);
    }
    return keys.map((key) => {
      try {
        const draft = JSON.parse(localStorage.getItem(key) ?? "null") as LocalDraft | null;
        const valid =
          draft &&
          typeof draft.userId === "string" &&
          typeof draft.docId === "string" &&
          typeof draft.savedAt === "number" &&
          draft.form &&
          typeof draft.form === "object";
        return { key, draft: valid ? draft : null };
      } catch {
        return { key, draft: null };
      }
    });
  } catch {
    return [];
  }
}

function removeKey(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* storage is blocked */
  }
}

export function writeLocalDraft(draft: Omit<LocalDraft, "savedAt">) {
  if (typeof window === "undefined" || !draft.userId) return;
  try {
    localStorage.setItem(
      draftKey(draft.userId, draft.docId),
      JSON.stringify({ ...draft, savedAt: Date.now() })
    );
  } catch {
    /* storage is full or blocked, the form keeps working */
  }
}

export function removeLocalDraft(userId: string, docId: string) {
  if (typeof window === "undefined") return;
  removeKey(draftKey(userId, docId));
}

/** Drafts of this user only, newest first. */
export function listLocalDrafts(userId: string): LocalDraft[] {
  const now = Date.now();
  return readAll()
    .map((item) => item.draft)
    .filter(
      (draft): draft is LocalDraft =>
        draft !== null && draft.userId === userId && now - draft.savedAt < MAX_AGE_MS
    )
    .sort((a, b) => b.savedAt - a.savedAt);
}

/** Remove expired drafts and drafts of any other user. Pass null to remove all. */
export function purgeLocalDrafts(keepUserId: string | null) {
  const now = Date.now();
  for (const { key, draft } of readAll()) {
    if (!draft || draft.userId !== keepUserId || now - draft.savedAt >= MAX_AGE_MS) {
      removeKey(key);
    }
  }
}

/** Other open tabs watch this key, and close the report they still show. */
export const SIGNED_OUT_KEY = "dh-signed-out";

/** Remove everything private that this site keeps in the browser. */
export function clearPrivateBrowserData() {
  if (typeof window === "undefined") return;
  purgeLocalDrafts(null);
  try {
    localStorage.setItem(SIGNED_OUT_KEY, String(Date.now()));
  } catch {
    /* storage is blocked */
  }
  try {
    const keys: string[] = [];
    for (let index = 0; index < sessionStorage.length; index += 1) {
      const key = sessionStorage.key(index);
      if (key?.startsWith("hili-") || key === "dh-paid-email" || key === "dh-paid-txn") keys.push(key);
    }
    keys.forEach((key) => sessionStorage.removeItem(key));
  } catch {
    /* storage is blocked */
  }
}
