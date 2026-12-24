import { NextResponse } from "next/server";
import { assertAccountQuota, assertHiliReady, requireHiliUser } from "@/lib/hili-access";
import {
  HILI_MAX_MESSAGE_CHARS,
  HILI_MAX_MESSAGES,
  HILI_OFF_TOPIC_REPLY,
  askHili,
  getAccountHiliUsage,
  mergeDraft,
  markHiliProviderUnavailable,
  recordHiliUsage,
  sanitizeDraft,
  type HiliMessage,
} from "@/lib/hili";

export const maxDuration = 60;

function readMessages(input: unknown): HiliMessage[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > HILI_MAX_MESSAGES) {
    return null;
  }
  const messages: HiliMessage[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") return null;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") {
      return null;
    }
    const trimmed = content.trim();
    if (!trimmed || trimmed.length > HILI_MAX_MESSAGE_CHARS) return null;
    messages.push({ role, content: trimmed });
  }
  return messages;
}

export async function POST(request: Request) {
  const auth = await requireHiliUser();
  if (auth.error) return auth.error;

  const blocked = await assertHiliReady(auth.user.id);
  if (blocked) return blocked;

  const body = (await request.json().catch(() => null)) as {
    consent?: boolean;
    sessionId?: string;
    messages?: unknown;
    draft?: unknown;
  } | null;

  if (!body?.consent) {
    return NextResponse.json(
      { error: "לפני שליחה להילי צריך לאשר שהתוכן ישמש למילוי טיוטת הדוח." },
      { status: 400 }
    );
  }

  const sessionId = String(body.sessionId ?? "").trim().slice(0, 80);
  if (!sessionId) {
    return NextResponse.json({ error: "חסר מזהה שיחה" }, { status: 400 });
  }

  const messages = readMessages(body.messages);
  if (!messages) {
    return NextResponse.json({ error: "ההודעה אינה תקינה" }, { status: 400 });
  }

  const quota = await assertAccountQuota(auth.user.id, sessionId);
  if (quota instanceof NextResponse) return quota;

  const currentDraft = sanitizeDraft(body.draft);

  try {
    const result = await askHili({ messages, draft: currentDraft });
    const draft = result.offTopic
      ? currentDraft
      : mergeDraft(currentDraft, result.draft);
    const readyForForm =
      !result.offTopic &&
      Boolean(draft.kindergartenName.trim()) &&
      (result.readyForForm || Boolean(draft.instructorName.trim()));

    await recordHiliUsage({
      userId: auth.user.id,
      kind: "chat",
      reportSessionId: sessionId,
      estimatedCostAgorot: 8,
    });

    if (readyForForm && !quota.already) {
      await recordHiliUsage({
        userId: auth.user.id,
        kind: "draft",
        reportSessionId: sessionId,
      });
    }

    return NextResponse.json({
      reply: result.offTopic ? HILI_OFF_TOPIC_REPLY : result.reply,
      offTopic: result.offTopic,
      draft,
      missing: result.missing,
      readyForForm,
      usage: await getAccountHiliUsage(auth.user.id),
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "provider_error";
    if (code === "provider_quota" || code === "provider_error") {
      markHiliProviderUnavailable(code);
    }
    await recordHiliUsage({
      userId: auth.user.id,
      kind: "chat",
      reportSessionId: sessionId,
      errorCode: code,
    });
    return NextResponse.json(
      {
        error:
          code === "provider_quota"
            ? "הילי לא זמינה כרגע בגלל מכסת הספק. אפשר למלא את הדוח בטופס הידני."
            : "הילי לא הצליחה לענות כרגע. אפשר לנסות שוב, או למלא בטופס הידני.",
      },
      { status: 502 }
    );
  }
}
