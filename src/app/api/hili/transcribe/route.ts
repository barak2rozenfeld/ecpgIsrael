import { NextResponse } from "next/server";
import {
  assertHiliReady,
  claimHili,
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
  transcribeHiliAudio,
  updateHiliRequest,
} from "@/lib/hili";

export const maxDuration = 60;

/** The estimated cost of a recording, in agorot. */
function audioCost(seconds: number) {
  return Math.max(1, Math.ceil(seconds / 6));
}

export async function POST(request: Request) {
  // The answer has to be sent before the server stops the request.
  const deadline = Date.now() + 54_000;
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

  const claim = await claimHili({
    userId: auth.user.id,
    kind: "transcribe",
    reportKey,
    audioSeconds: estimatedSeconds,
    costAgorot: audioCost(estimatedSeconds),
  });
  if (claim instanceof NextResponse) return claim;

  try {
    const { text, seconds } = await transcribeHiliAudio(
      file,
      file.name || "hili-audio.webm",
      deadline
    );
    // The provider's own measurement is used when it sends one.
    const audioSeconds = seconds > 0 ? Math.ceil(seconds) : estimatedSeconds;
    if (audioSeconds !== estimatedSeconds) {
      await updateHiliRequest(claim, { audioSeconds, costAgorot: audioCost(audioSeconds) });
    }
    return NextResponse.json({
      text,
      usage: await getAccountHiliUsage(auth.user.id).catch(() => null),
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "provider_error";
    if (isProviderOutage(error)) {
      markHiliProviderUnavailable(code);
    }
    // Kept for monitoring. A failed recording does not use up the minutes.
    await updateHiliRequest(claim, { errorCode: code, costAgorot: 0 });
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
