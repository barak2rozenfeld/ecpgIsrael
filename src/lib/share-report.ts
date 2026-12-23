export function reportShareText(kindergartenName: string) {
  return `שלום,\nמצ"ב דו"ח למעון ${kindergartenName}.\n\nבברכה ובתודה מראש`;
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

type SharePdfResult = "shared" | "cancelled" | "needs-tap" | "fallback";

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
  window.open(
    `https://wa.me/?text=${encodeURIComponent(options.text)}`,
    "_blank"
  );
  return "fallback";
}

export const SHARE_FALLBACK_NOTE =
  "קובץ ה־PDF ירד למכשיר. נפתחה הודעת וואטסאפ, ואפשר לצרף אליה את הקובץ.";

export const SHARE_READY_NOTE =
  "הקובץ מוכן. לחיצה נוספת על שיתוף בוואטסאפ תצרף אותו להודעה.";
