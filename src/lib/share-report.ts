export function reportShareText(kindergartenName: string) {
  // The sentence already says the word, so a name that starts with it does not repeat it.
  const name = kindergartenName.trim().replace(/^מעון\s+/, "");
  return `שלום,\nמצ״ב דו״ח למעון ${name}.\n\nבברכה ובתודה מראש`;
}

export function whatsappLink(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Some phones read the file after the click returns.
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function canSharePdfFile(file: File) {
  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
  };
  try {
    return Boolean(
      typeof nav.share === "function" && nav.canShare?.({ files: [file] })
    );
  } catch {
    return false;
  }
}

export function shareActivationActive() {
  const activation = (
    navigator as Navigator & { userActivation?: { isActive: boolean } }
  ).userActivation;
  return activation?.isActive !== false;
}

export async function pdfFileFromBlob(blob: Blob, name: string) {
  return new File([blob], name, { type: "application/pdf" });
}

type SharePdfResult = "shared" | "cancelled" | "needs-tap" | "fallback" | "blocked";

export async function sharePreparedPdf(options: {
  file: File;
  title: string;
  text: string;
  download: () => void;
}): Promise<SharePdfResult> {
  if (canSharePdfFile(options.file)) {
    if (!shareActivationActive()) return "needs-tap";
    try {
      await navigator.share({
        files: [options.file],
        title: options.title,
      });
      return "shared";
    } catch (error) {
      const name = (error as DOMException).name;
      if (name === "AbortError") return "cancelled";
      if (name === "NotAllowedError") return "needs-tap";
    }
  }

  options.download();
  const opened = window.open(whatsappLink(options.text), "_blank");
  // A blocked window returns null, and saying that it opened would be wrong.
  if (!opened) return "blocked";
  opened.opener = null;
  return "fallback";
}

export const SHARE_FALLBACK_NOTE =
  "קובץ ה־PDF ירד למכשיר. נפתחה הודעת וואטסאפ, ואפשר לצרף אליה את הקובץ.";

export const SHARE_BLOCKED_NOTE =
  "קובץ ה־PDF ירד למכשיר, אבל הדפדפן חסם את פתיחת וואטסאפ. אפשר לפתוח אותה מהקישור ולצרף את הקובץ.";

export const SHARE_READY_NOTE =
  "הקובץ מוכן. לחיצה נוספת על שיתוף בוואטסאפ תצרף אותו להודעה.";
