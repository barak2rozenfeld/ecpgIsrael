/**
 * Hebrew dictation with the speech recognition that is built into the browser.
 * It is free and the site never receives the audio, only the text. The browser
 * itself may send the audio to its maker while listening.
 */

type Result = { isFinal: boolean; 0: { transcript: string } };

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<Result> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function recognitionClass(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const host = window as unknown as {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

export function canDictate() {
  return recognitionClass() !== null;
}

/** After this many turns in a row with no words, the microphone is closed. */
const MAX_SILENT_TURNS = 3;

const ERRORS: Record<string, string> = {
  "not-allowed": "אין הרשאה למיקרופון. אפשר לאשר אותה בהגדרות הדפדפן, או לכתוב.",
  "service-not-allowed": "הדפדפן לא מאפשר תמלול במכשיר הזה. אפשר לכתוב את ההודעה.",
  "language-not-supported": "הדפדפן הזה לא מתמלל עברית. אפשר לכתוב את ההודעה.",
  "audio-capture": "לא נמצא מיקרופון. אפשר לכתוב את ההודעה.",
  network: "התמלול דורש חיבור לאינטרנט. אפשר לנסות שוב או לכתוב.",
};

const OTHER_ERROR = "התמלול נעצר בגלל תקלה. אפשר לנסות שוב או לכתוב.";

export type Dictation = {
  /** Finish, and keep the words that are still being worked out. */
  stop: () => void;
  /** Close at once. Nothing more is reported. */
  cancel: () => void;
};

/**
 * Listen until stopped. One turn is one sentence: continuous mode repeats words
 * on some Android phones, so a new turn is started instead.
 */
export function startDictation(handlers: {
  /** Everything heard since the start. */
  onText: (text: string) => void;
  /** Called once. The message is empty when there was no failure. */
  onEnd: (error: string) => void;
}): Dictation | null {
  const Engine = recognitionClass();
  if (!Engine) return null;
  let done = false;
  let stopping = false;
  let failure = "";
  let heard = "";
  let silentTurns = 0;
  let active: Recognition | null = null;

  function end(error: string) {
    if (done) return;
    done = true;
    handlers.onEnd(error);
  }

  function listen() {
    const recognition = new (Engine as new () => Recognition)();
    let turn = "";
    recognition.lang = "he-IL";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      if (done) return;
      turn = Array.from(event.results, (result) => result[0].transcript.trim())
        .filter(Boolean)
        .join(" ");
      handlers.onText([heard, turn].filter(Boolean).join(" "));
    };
    recognition.onerror = (event) => {
      // Silence and our own stop are not failures.
      if (event.error === "no-speech" || event.error === "aborted") return;
      failure = ERRORS[event.error] ?? OTHER_ERROR;
    };
    recognition.onend = () => {
      if (done) return;
      heard = [heard, turn].filter(Boolean).join(" ");
      silentTurns = turn ? 0 : silentTurns + 1;
      if (failure || stopping || silentTurns >= MAX_SILENT_TURNS) return end(failure);
      listen();
    };
    active = recognition;
    try {
      recognition.start();
    } catch {
      end(OTHER_ERROR);
    }
  }

  listen();
  return {
    stop() {
      stopping = true;
      active?.stop();
    },
    cancel() {
      done = true;
      active?.abort();
    },
  };
}
