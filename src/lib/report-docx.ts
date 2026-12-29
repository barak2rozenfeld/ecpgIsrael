import { israelToday } from "@/lib/report-dates";
import {
  REPORT_COLS,
  REPORT_HEADINGS,
  REPORT_ROWS,
  reportFileName,
  type ReportForm,
} from "@/lib/report-form";
import { downloadBlob } from "@/lib/share-report";

/** A4 width less the two side margins, in twentieths of a point. */
const PAGE_MARGIN = 720;
const CONTENT_WIDTH = 11906 - PAGE_MARGIN * 2;
const COLUMN_WIDTHS = [1989, 2826, 2826, CONTENT_WIDTH - 1989 - 2826 * 2];
const FONT = { ascii: "Arial", hAnsi: "Arial", cs: "Arial", eastAsia: "Arial" };

/** Word takes only bitmap pictures, so the logo is redrawn as a PNG. */
async function loadLogo(source: string) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = source;
  await image.decode();
  const width = image.naturalWidth || 220;
  const height = image.naturalHeight || 72;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(image, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return null;
  const fit = Math.min(1, 220 / width, 72 / height);
  return {
    data: await blob.arrayBuffer(),
    width: Math.round(width * fit),
    height: Math.round(height * fit),
  };
}

export async function buildReportDocx(form: ReportForm, brandLogo?: string | null) {
  const {
    AlignmentType,
    BorderStyle,
    Document,
    Footer,
    ImageRun,
    Packer,
    PageNumber,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = await import("docx");

  type Style = { bold?: boolean; size?: number; color?: string };
  type ParagraphStyle = Style & { center?: boolean; after?: number; before?: number; keepNext?: boolean };

  /** Sizes are in points. Every run and paragraph is marked right to left. */
  const run = (text: string, { bold, size = 10, color = "1F2937" }: Style = {}) =>
    new TextRun({
      text,
      bold,
      size: size * 2,
      color,
      font: FONT,
      rightToLeft: true,
      language: { bidirectional: "he-IL" },
    });

  const paragraph = (
    children: InstanceType<typeof TextRun>[],
    { center, after = 40, before = 0, keepNext }: ParagraphStyle = {}
  ) =>
    new Paragraph({
      bidirectional: true,
      alignment: center ? AlignmentType.CENTER : undefined,
      spacing: { after, before },
      keepNext,
      children,
    });

  /** One paragraph for every line that was typed. */
  const lines = (value: string, style: ParagraphStyle = {}) =>
    (value || "").split(/\r?\n/).map((line) => paragraph([run(line, style)], style));

  const fill = (color: string) => ({ fill: color, color: "auto", type: ShadingType.CLEAR });
  const line = { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" };
  const borders = { top: line, bottom: line, left: line, right: line };
  const margins = { top: 100, bottom: 100, left: 110, right: 110 };

  const cell = (
    children: InstanceType<typeof Paragraph>[],
    width: number,
    shade: string
  ) =>
    new TableCell({
      children,
      width: { size: width, type: WidthType.DXA },
      shading: fill(shade),
      borders,
      margins,
    });

  const box = (children: InstanceType<typeof Paragraph>[], shade: string) =>
    new Table({
      visuallyRightToLeft: true,
      width: { size: CONTENT_WIDTH, type: WidthType.DXA },
      columnWidths: [CONTENT_WIDTH],
      rows: [new TableRow({ children: [cell(children, CONTENT_WIDTH, shade)] })],
    });

  const logo = brandLogo ? await loadLogo(brandLogo).catch(() => null) : null;

  const detail = (label: string, value: string) =>
    paragraph([
      run(`${label}: `, { bold: true, size: 11, color: "5B21B6" }),
      run(value || "", { size: 11 }),
    ]);

  const table = new Table({
    visuallyRightToLeft: true,
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: COLUMN_WIDTHS,
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: REPORT_HEADINGS.map((heading, index) =>
          cell(
            [paragraph([run(heading, { bold: true, color: "FFFFFF" })], { center: true })],
            COLUMN_WIDTHS[index],
            "6D28D9"
          )
        ),
      }),
      ...REPORT_ROWS.map((row) => {
        const shade = row.bg.slice(1).toUpperCase();
        const first = [
          paragraph([run(row.label, { bold: true, size: 11, color: row.color.slice(1) })]),
        ];
        if (row.staff) {
          first.push(paragraph([run("צוות:", { bold: true, color: "334155" })], { before: 80 }));
          first.push(...lines(form[`${row.key}Staff`] ?? "", { color: "334155" }));
        }
        return new TableRow({
          children: [
            cell(first, COLUMN_WIDTHS[0], shade),
            ...REPORT_COLS.map((col, index) =>
              cell(lines(form[`${row.key}${col}`] ?? ""), COLUMN_WIDTHS[index + 1], shade)
            ),
          ],
        });
      }),
    ],
  });

  const notes = form.notes?.trim()
    ? [
        paragraph([], { before: 120 }),
        box(
          [
            paragraph([run("הערות / דגשים לביקור הבא:", { bold: true, size: 12, color: "92400E" })], {
              after: 100,
              keepNext: true,
            }),
            ...lines(form.notes, { size: 11, color: "451A03" }),
          ],
          "FFFBEB"
        ),
      ]
    : [];

  const doc = new Document({
    title: "דוח הדרכה במעון",
    styles: { default: { document: { run: { font: FONT, size: 20 } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: PAGE_MARGIN, bottom: PAGE_MARGIN, left: PAGE_MARGIN, right: PAGE_MARGIN },
          },
        },
        footers: {
          default: new Footer({
            children: [
              paragraph(
                [
                  new TextRun({
                    children: ["עמוד ", PageNumber.CURRENT, " מתוך ", PageNumber.TOTAL_PAGES],
                    size: 18,
                    color: "475569",
                    font: FONT,
                    rightToLeft: true,
                  }),
                ],
                { center: true }
              ),
            ],
          }),
        },
        children: [
          ...(logo
            ? [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new ImageRun({
                      type: "png",
                      data: logo.data,
                      transformation: { width: logo.width, height: logo.height },
                    }),
                  ],
                }),
              ]
            : []),
          paragraph([run("דוח הדרכה במעון", { bold: true, size: 22, color: "6D28D9" })], {
            center: true,
          }),
          paragraph([run("הופק מטופס התיעוד", { size: 12, color: "475569" })], {
            center: true,
            after: 200,
          }),
          box(
            [
              detail("שם המעון", form.kindergartenName),
              ...(form.kindergartenAddress?.trim()
                ? [detail("כתובת", form.kindergartenAddress)]
                : []),
              detail("סמל מעון", form.kindergartenSymbol),
              detail("רשות", form.authority),
              detail("תאריך", form.reportDate),
              detail("שם המדריכה או המדריך", form.instructorName),
            ],
            "F8FAFC"
          ),
          // Two tables with nothing between them are joined by Word.
          paragraph([], { before: 120 }),
          table,
          ...notes,
          paragraph(
            [run(`נוצר מטופס התיעוד · ${form.reportDate || israelToday()}`, { size: 9, color: "475569" })],
            { center: true, before: 360 }
          ),
        ],
      },
    ],
  });

  return Packer.toBlob(doc);
}

export async function downloadReportDocx(form: ReportForm, brandLogo?: string | null) {
  downloadBlob(await buildReportDocx(form, brandLogo), reportFileName(form, "docx"));
}
