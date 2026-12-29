import { measureReport, planPages } from "@/lib/report-pages";

const PAGE_W_MM = 210;
const PAGE_H_MM = 297;
/** Kept empty at the top of every page after the first, which has its own padding. */
const TOP_MM = 12;
/** Kept empty at the bottom of every page, for the page number. */
const BOTTOM_MM = 14;
/** Phones refuse to draw a larger image, and return an empty page instead. */
const MAX_CANVAS_AREA = 16_000_000;
const SCALE = 2;

/** A lower scale and quality make a smaller file, for sending by email. */
export async function buildReportPdf(
  node: HTMLElement,
  { scale: renderScale = SCALE, quality = 0.95 }: { scale?: number; quality?: number } = {}
) {
  const html2canvas = (await import("html2canvas")).default;
  const { jsPDF } = await import("jspdf");

  // A logo that is still loading would be missing and would move the page cuts.
  await Promise.all(
    [...node.querySelectorAll("img")].map((img) => img.decode().catch(() => undefined))
  );
  await document.fonts?.ready;

  const width = node.offsetWidth || 800;
  const layout = measureReport(node);
  const pxPerMm = width / PAGE_W_MM;
  const pages = planPages(
    layout,
    (PAGE_H_MM - BOTTOM_MM) * pxPerMm,
    (PAGE_H_MM - TOP_MM - BOTTOM_MM) * pxPerMm
  );

  const render = (slice?: { y: number; height: number }) =>
    html2canvas(node, {
      scale: renderScale,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false,
      windowWidth: 800,
      ...slice,
    });

  // A long report does not fit in one image on a phone, so it is drawn page by
  // page. A short one is drawn once and cut, which is faster.
  const whole =
    width * layout.height * renderScale * renderScale <= MAX_CANVAS_AREA ? await render() : null;
  const scale = whole ? whole.width / width : renderScale;

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  for (const [index, page] of pages.entries()) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(PAGE_H_MM * pxPerMm * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("הדפדפן לא הצליח להכין את הקובץ");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);

    let y = index === 0 ? 0 : Math.round(TOP_MM * pxPerMm * scale);
    const copy = async (top: number, bottom: number) => {
      const source = whole ?? (await render({ y: top, height: bottom - top }));
      const from = whole ? Math.round(top * scale) : 0;
      const size = Math.min(
        Math.round(bottom * scale) - Math.round(top * scale),
        source.height - from
      );
      if (size > 0) {
        context.drawImage(source, 0, from, source.width, size, 0, y, source.width, size);
        y += size;
      }
      if (!whole) {
        // Release the memory right away, which matters on phones.
        source.width = 0;
        source.height = 0;
      }
    };
    if (page.repeatHeader && layout.header) {
      await copy(layout.header.top, layout.header.bottom);
    }
    await copy(page.top, page.bottom);

    if (pages.length > 1) {
      context.fillStyle = "#475569";
      context.font = `${Math.round(11 * scale)}px Arial, Helvetica, sans-serif`;
      context.textAlign = "center";
      context.direction = "rtl";
      context.fillText(
        `עמוד ${index + 1} מתוך ${pages.length}`,
        canvas.width / 2,
        canvas.height - Math.round(6 * pxPerMm * scale)
      );
    }

    if (index > 0) pdf.addPage();
    pdf.addImage(
      canvas.toDataURL("image/jpeg", quality),
      "JPEG",
      0,
      0,
      PAGE_W_MM,
      PAGE_H_MM,
      undefined,
      "FAST"
    );
    canvas.width = 0;
    canvas.height = 0;
  }
  if (whole) {
    whole.width = 0;
    whole.height = 0;
  }
  return pdf;
}
