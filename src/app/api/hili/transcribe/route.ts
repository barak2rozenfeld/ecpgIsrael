import { NextResponse } from "next/server";
import { assertAccountQuota, assertHiliReady, requireHiliUser } from "@/lib/hili-access";
import {
  HILI_MAX_AUDIO_BYTES,
  HILI_MAX_AUDIO_SECONDS,
  getAccountHiliUsage,
  isAllowedAudioType,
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

  if (String(form.get("consent") ?? "") !== "true") {
    return NextResponse.json(
      { error: "לפני הקלטה להילי צריך לאשר שהתוכן ישמש למילוי טיוטת הדוח." },
      { status: 400 }
    );
  }

  const sessionId = String(form.get("sessionId") ?? "").trim().slice(0, 80);
  if (!sessionId) {
    return NextResponse.json({ error: "חסר מזהה שיחה" }, { status: 400 });
  }

  const quota = await assertAccountQuota(auth.user.id, sessionId);
  if (quota instanceof NextResponse) return quota;

  const file = form.get("audio");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "חסר קובץ הקלטה" }, { status: 400 });
  }
  if (!isAllowedAudioType(file.type || "audio/webm")) {
    return NextResponse.json({ error: "סוג הקובץ אינו נתמך להקלטה" }, { status: 400 });
  }
  if (file.size <= 0 || file.size > HILI_MAX_AUDIO_BYTES) {
    return NextResponse.json(
      { error: "ההקלטה ארוכה או כבדה מדי. אפשר להקליט עד 8 דקות." },
      { status: 400 }
    );
  }

  const durationSeconds = Number(form.get("durationSeconds") ?? 0);
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return NextResponse.json({ error: "חסר אורך הקלטה" }, { status: 400 });
  }
  if (durationSeconds > HILI_MAX_AUDIO_SECONDS + 2) {
    return NextResponse.json(
      { error: "אפשר להקליט עד 8 דקות, ורק אחרי הביקור." },
      { status: 400 }
    );
  }

  const usage = await getAccountHiliUsage(auth.user.id);
  if (durationSeconds > usage.audioSecondsRemaining) {
    return NextResponse.json(
      {
        error: "הגעת לתקרת דקות ההקלטה החודשית. הטופס הידני נשאר פתוח.",
        usage,
      },
      { status: 429 }
    );
  }

  try {
    const text = await transcribeHiliAudio(file, file.name || "hili-audio.webm");
    await recordHiliUsage({
      userId: auth.user.id,
      kind: "transcribe",
      reportSessionId: sessionId,
      audioSeconds: durationSeconds,
      estimatedCostAgorot: Math.max(1, Math.ceil(durationSeconds / 6)),
    });
    return NextResponse.json({
      text,
      usage: await getAccountHiliUsage(auth.user.id),
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "provider_error";
    if (code === "provider_quota" || code === "provider_error") {
      markHiliProviderUnavailable(code);
    }
    await recordHiliUsage({
      userId: auth.user.id,
      kind: "transcribe",
      reportSessionId: sessionId,
      audioSeconds: durationSeconds,
      errorCode: code,
    });
    return NextResponse.json(
      {
        error:
          code === "provider_quota"
            ? "הילי לא זמינה כרגע בגלל מכסת הספק. אפשר למלא את הדוח בטופס הידני."
            : "התמלול נכשל. אפשר לנסות שוב, או לכתוב את ההודעה.",
      },
      { status: 502 }
    );
  }
}
