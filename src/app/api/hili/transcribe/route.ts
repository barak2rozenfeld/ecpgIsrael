import { NextResponse } from "next/server";
import {
  assertAccountQuota,
  assertHiliReady,
  hiliReportKey,
  requireHiliUser,
} from "@/lib/hili-access";
import {
  HILI_MAX_AUDIO_BYTES,
  HILI_MAX_AUDIO_SECONDS,
  chargedAudioSeconds,
  getAccountHiliUsage,
  isAllowedAudioType,
  isProviderOutage,
  markHiliProviderUnavailable,
  recordHiliUsage,
  transcribeHiliAudio,
} from "@/lib/hili";

export const maxDuration = 60;

export async function POST(request: Request) {
  const auth = await requireHiliUser();
  if (auth.error) return auth.error;

  const blocked = await assertHiliReady(auth.user.id);
  if (blocked) return blocked;

  const form = await request.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ error: "לא התקבלה הקלטה" }, { status: 400 });
  }

  const sessionId = String(form.get("sessionId") ?? "").trim().slice(0, 80);
  if (!sessionId) {
    return NextResponse.json({ error: "חסר מזהה שיחה" }, { status: 400 });
  }

  const reportKey = hiliReportKey(form.get("docId"), sessionId);
  const quota = await assertAccountQuota(auth.user.id, reportKey);
  if (quota instanceof NextResponse) return quota;

  const file = form.get("audio");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "חסר קובץ הקלטה" }, { status: 400 });
  }
  const type = file.type || "audio/webm";
  if (!isAllowedAudioType(type)) {
    return NextResponse.json({ error: "סוג הקובץ אינו נתמך להקלטה" }, { status: 400 });
  }
  if (file.size <= 0 || file.size > HILI_MAX_AUDIO_BYTES) {
    return NextResponse.json(
      { error: "ההקלטה ארוכה או כבדה מדי. אפשר להקליט עד 8 דקות." },
      { status: 400 }
    );
  }

  const claimedSeconds = Number(form.get("durationSeconds") ?? 0);
  if (!Number.isFinite(claimedSeconds) || claimedSeconds <= 0) {
    return NextResponse.json({ error: "חסר אורך הקלטה" }, { status: 400 });
  }
  if (claimedSeconds > HILI_MAX_AUDIO_SECONDS + 2) {
    return NextResponse.json(
      { error: "אפשר להקליט עד 8 דקות, ורק אחרי הביקור." },
      { status: 400 }
    );
  }
  const estimatedSeconds = chargedAudioSeconds(claimedSeconds, file.size, type);

  const usage = await getAccountHiliUsage(auth.user.id);
  if (estimatedSeconds > usage.audioSecondsRemaining) {
    return NextResponse.json(
      {
        error: "הגעת לתקרת דקות ההקלטה החודשית. הטופס הידני נשאר פתוח.",
        usage,
      },
      { status: 429 }
    );
  }

  try {
    const { text, seconds } = await transcribeHiliAudio(file, file.name || "hili-audio.webm");
    // The provider's own measurement is used when it sends one.
    const audioSeconds = seconds > 0 ? Math.ceil(seconds) : estimatedSeconds;
    await recordHiliUsage({
      userId: auth.user.id,
      kind: "transcribe",
      reportSessionId: reportKey,
      audioSeconds,
      estimatedCostAgorot: Math.max(1, Math.ceil(audioSeconds / 6)),
    });
    return NextResponse.json({
      text,
      usage: await getAccountHiliUsage(auth.user.id),
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "provider_error";
    if (isProviderOutage(error)) {
      markHiliProviderUnavailable(code);
    }
    // Kept for monitoring. A failed recording does not use up the minutes.
    await recordHiliUsage({
      userId: auth.user.id,
      kind: "transcribe",
      reportSessionId: reportKey,
      audioSeconds: estimatedSeconds,
      errorCode: code.slice(0, 60),
    });
    return NextResponse.json(
      {
        error:
          code === "provider_quota"
            ? "הילי לא זמינה כרגע בגלל מכסת הספק. אפשר למלא את הדוח בטופס הידני."
            : "התמלול נכשל. ההקלטה נשמרה כאן, ואפשר לנסות שוב.",
      },
      { status: 502 }
    );
  }
}
