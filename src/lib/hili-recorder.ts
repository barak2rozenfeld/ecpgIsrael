/**
 * Recording in parts.
 *
 * One long file can be too heavy to send, mainly on iPhone, and a single failed
 * upload would lose the whole visit. The microphone stays open, and every few
 * minutes a new file starts. Each file is complete and can be sent by itself.
 */
export type AudioPart = { blob: Blob; seconds: number };

export const PART_SECONDS = 150;

type Active = {
  recorder: MediaRecorder;
  startedAt: number;
  done: Promise<AudioPart>;
};

function recorderOptions(): MediaRecorderOptions {
  const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  const mimeType = types.find((type) => MediaRecorder.isTypeSupported(type));
  return mimeType ? { mimeType, audioBitsPerSecond: 32000 } : { audioBitsPerSecond: 32000 };
}

function start(stream: MediaStream, onError: () => void): Active {
  const recorder = new MediaRecorder(stream, recorderOptions());
  const chunks: Blob[] = [];
  const startedAt = Date.now();
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  const done = new Promise<AudioPart>((resolve) => {
    recorder.onstop = () => {
      resolve({
        blob: new Blob(chunks, { type: recorder.mimeType || "audio/webm" }),
        seconds: Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
      });
    };
  });
  recorder.onerror = onError;
  recorder.start(250);
  return { recorder, startedAt, done };
}

export class PartRecorder {
  private active: Active;
  private finished: Promise<AudioPart>[] = [];

  /** `onInterrupted` runs when the microphone stopped without a request, as in a phone call. */
  constructor(
    private readonly stream: MediaStream,
    private readonly onInterrupted: () => void
  ) {
    this.active = start(stream, onInterrupted);
    // A track that this class stops by itself does not send "ended".
    stream.getTracks().forEach((track) => track.addEventListener("ended", onInterrupted));
  }

  /** Call regularly while recording. */
  tick() {
    if (Date.now() - this.active.startedAt < PART_SECONDS * 1000) return;
    const previous = this.active;
    // The new file starts before the old one stops, so no words are lost.
    this.active = start(this.stream, this.onInterrupted);
    this.finished.push(previous.done);
    if (previous.recorder.state !== "inactive") previous.recorder.stop();
  }

  async stop(): Promise<AudioPart[]> {
    this.finished.push(this.active.done);
    if (this.active.recorder.state !== "inactive") this.active.recorder.stop();
    const parts = await Promise.all(this.finished);
    this.stream.getTracks().forEach((track) => track.stop());
    return parts.filter((part) => part.blob.size > 0);
  }

  release() {
    if (this.active.recorder.state !== "inactive") this.active.recorder.stop();
    this.stream.getTracks().forEach((track) => track.stop());
  }
}
