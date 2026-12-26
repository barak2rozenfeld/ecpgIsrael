import { measureReport, planPages } from "@/lib/report-pages";

const PAGE_W_MM = 210;
const PAGE_H_MM = 297;
/** Kept empty at the top of every page after the first, which has its own padding. */
const TOP_MM = 12;
/** Kept empty at the bottom of every page, for the page number. */
const BOTTOM_MM = 14;
/** Phones refuse to draw a larger image, and return an empty page instead. */
const MAX_CANVAS_AREA = 16_000_000;

export async function buildReportPdf(node: HTMLElement) {
  const html2canvas = (await import("html2canvas")).default;
  const { jsPDF } = await import("jspdf");

  const width = node.offsetWidth || 800;
  const layout = measureReport(node);
  const pxPerMm = width / PAGE_W_MM;
  const pages = planPages(
    layout,
    (PAGE_H_MM - BOTTOM_MM) * pxPerMm,
    (PAGE_H_MM - TOP_MM - BOTTOM_MM) * pxPerMm
  );

  const source = await html2canvas(node, {
    scale: Math.min(2, Math.sqrt(MAX_CANVAS_AREA / (width * layout.height))),
    useCORS: true,
    backgroundColor: "#ffffff",
    logging: false,
    windowWidth: 800,
  });
  const scale = source.width / width;

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  pages.forEach((page, index) => {
    const canvas = document.createElement("canvas");
    canvas.width = source.width;
    canvas.height = Math.round(PAGE_H_MM * pxPerMm * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("הדפדפן לא הצליח להכין את הקובץ");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);

    let y = index === 0 ? 0 : Math.round(TOP_MM * pxPerMm * scale);
    const copy = (top: number, bottom: number) => {
      const from = Math.round(top * scale);
      const size = Math.min(Math.round(bottom * scale), source.height) - from;
      if (size <= 0) return;
      context.drawImage(source, 0, from, source.width, size, 0, y, source.width, size);
      y += size;
    };
    if (page.repeatHeader && layout.header) {
      copy(layout.header.top, layout.header.bottom);
    }
    copy(page.top, page.bottom);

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
      canvas.toDataURL("image/jpeg", 0.95),
      "JPEG",
      0,
      0,
      PAGE_W_MM,
      PAGE_H_MM,
      undefined,
      "FAST"
    );
    // Release the memory right away, which matters on phones.
    canvas.width = 0;
    canvas.height = 0;
  });
  source.width = 0;
  source.height = 0;
  return pdf;
}
