import { SaveError, type SavePayload, type SaveResult } from "@/lib/report-doc";
import { normalizeReportData } from "@/lib/report-form";

/** Browsers refuse a keepalive request above 64KB. */
const KEEPALIVE_LIMIT_BYTES = 60_000;

export async function sendReport(
  payload: SavePayload,
  userId: string
): Promise<SaveResult> {
  const body = JSON.stringify({
    id: payload.id,
    isNew: payload.isNew,
    baseUpdatedAt: payload.updatedAt,
    userId,
    data: payload.form,
  });

  let response: Response;
  try {
    response = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: new Blob([body]).size < KEEPALIVE_LIMIT_BYTES,
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new SaveError("אין חיבור לאתר כרגע.", "network");
  }

  const json = (await response.json().catch(() => null)) as {
    id?: string;
    updatedAt?: string | null;
    error?: string;
    conflict?: { updatedAt: string | null; data: unknown };
  } | null;

  if (response.ok && json?.id) return { updatedAt: json.updatedAt ?? null };

  if (response.status === 409 && json?.conflict) {
    throw new SaveError(json.error || "הדוח נערך גם במקום אחר.", "conflict", {
      updatedAt: json.conflict.updatedAt,
      form: normalizeReportData(json.conflict.data),
    });
  }
  if (response.status === 404 && json?.error) {
    throw new SaveError("הדוח הזה כבר לא נמצא בדוחות השמורים.", "missing");
  }
  if (response.ok || response.status >= 500 || response.status === 429) {
    throw new SaveError("האתר לא הגיב לשמירה.", "network");
  }
  throw new SaveError(json?.error || "שמירת הדוח נכשלה.", "rejected");
}
