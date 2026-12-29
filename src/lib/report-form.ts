export type ReportForm = Record<string, string>;

export type ReportRow = {
  key: string;
  label: string;
  color: string;
  bg: string;
  staff: boolean;
};

export const REPORT_ROWS: ReportRow[] = [
  { key: "manager", label: "ניהול המעון", color: "#6d28d9", bg: "#f3e8ff", staff: true },
  { key: "infants", label: "תינוקות", color: "#1e40af", bg: "#dbeafe", staff: true },
  { key: "toddlers", label: "פעוטות", color: "#065f46", bg: "#d1fae5", staff: true },
  { key: "olders", label: "בוגרים", color: "#92400e", bg: "#fef3c7", staff: true },
  { key: "mixed", label: "מעורבת", color: "#9d174d", bg: "#fce7f3", staff: true },
];

export const REPORT_COLS = ["DuringWork", "Reflective", "Operational"] as const;

/** Table headings, the same in the PDF and in the Word file. */
export const REPORT_HEADINGS = [
  "כיתות / סוג ההדרכה",
  "הדרכה תוך כדי עבודה",
  "הדרכה רפלקטיבית",
  "משימות אופרטיביות",
] as const;

/** Largest PDF that is sent by email. The server refuses a request above 4.5MB. */
export const MAX_EMAIL_PDF_BYTES = 4_000_000;

/** Set to "1" while text that Hili wrote was not yet checked by the user. */
export const HILI_REVIEW = "hiliReview";

export function emptyReportForm(): ReportForm {
  const form: ReportForm = {
    kindergartenName: "",
    kindergartenAddress: "",
    kindergartenSymbol: "",
    authority: "",
    reportDate: "",
    instructorName: "",
    notes: "",
  };
  for (const row of REPORT_ROWS) {
    if (row.staff) form[`${row.key}Staff`] = "";
    for (const col of REPORT_COLS) form[`${row.key}${col}`] = "";
  }
  return form;
}

export function parseReportData(data: unknown): ReportForm {
  if (!data) return {};
  if (typeof data === "string") {
    try {
      return parseReportData(JSON.parse(data));
    } catch {
      return {};
    }
  }
  if (typeof data !== "object" || Array.isArray(data)) return {};

  const parsed: ReportForm = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (typeof value === "string") parsed[key] = value;
    else if (typeof value === "number" || typeof value === "boolean") {
      parsed[key] = String(value);
    }
  }
  return parsed;
}

export function normalizeReportData(data: unknown): ReportForm {
  return { ...emptyReportForm(), ...parseReportData(data) };
}

export function mergeReportForm(current: ReportForm, incoming: ReportForm): ReportForm {
  const next = { ...current };
  for (const [key, value] of Object.entries(incoming)) {
    if (typeof value === "string" && value.trim()) next[key] = value.trim();
  }
  return next;
}

/** Same text in every field. Missing and empty fields are equal. */
export function sameReportForm(a: ReportForm, b: ReportForm) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((key) => (a[key] ?? "") === (b[key] ?? ""));
}

/**
 * Copy previous values into empty fields only. Text that was typed stays. Text
 * that Hili wrote and nobody approved still needs approval after the copy.
 */
export function fillEmptyFields(form: ReportForm, previous: ReportForm): ReportForm {
  const next = { ...form };
  for (const [key, value] of Object.entries(previous)) {
    // The date belongs to this visit.
    if (key === "reportDate" || key === HILI_REVIEW) continue;
    if (next[key]?.trim() || !value.trim()) continue;
    next[key] = value;
    if (previous[HILI_REVIEW] === "1") next[HILI_REVIEW] = "1";
  }
  return next;
}

export function kindergartenKey(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[״"'`׳]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^מעון /, "");
}

export function sameKindergarten(a: string, b: string) {
  const key = kindergartenKey(a);
  return Boolean(key) && key === kindergartenKey(b);
}

export function reportToForm(report: {
  kindergarten_name?: string | null;
  instructor_name?: string | null;
  report_date?: string | null;
  data?: unknown;
}): ReportForm {
  const form = normalizeReportData(report.data);
  if (!form.kindergartenName.trim()) {
    form.kindergartenName = report.kindergarten_name ?? "";
  }
  if (!form.instructorName.trim()) {
    form.instructorName = report.instructor_name ?? "";
  }
  if (!form.reportDate.trim()) {
    form.reportDate = report.report_date ?? "";
  }
  return form;
}

/** "למעון הדקל", also when the typed name already starts with "מעון". */
export function forKindergarten(name: string) {
  return `למעון ${name.trim().replace(/^מעון\s+/, "")}`;
}

/** The details of the place. They stay the same from one visit to the next. */
const PLACE_FIELDS = [
  "kindergartenName",
  "kindergartenAddress",
  "kindergartenSymbol",
  "authority",
  "instructorName",
] as const;

/**
 * A new and empty report for a kindergarten that already has reports: the
 * details of the place and the name of the instructor, with no staff names and
 * no text of an earlier visit. Each detail comes from the newest report of
 * that kindergarten that has it. The reports are ordered newest first.
 */
export function newVisitForm(
  source: Parameters<typeof reportToForm>[0],
  reports: Parameters<typeof reportToForm>[0][]
): ReportForm {
  const same = reports.filter((report) =>
    sameKindergarten(report.kindergarten_name ?? "", source.kindergarten_name ?? "")
  );
  const forms = (same.length ? same : [source]).map(reportToForm);
  const form = emptyReportForm();
  for (const field of PLACE_FIELDS) {
    form[field] = forms.map((item) => item[field]?.trim()).find(Boolean) ?? "";
  }
  return form;
}

export function reportFileName(form: ReportForm, extension: "pdf" | "docx" = "pdf") {
  const name = form.kindergartenName.trim() || "מעון";
  const parts = (form.reportDate || "").split(/[/.\-]/);
  let date = form.reportDate;
  if (parts.length >= 3) {
    const [d, m, y] = parts;
    date = `${d.padStart(2, "0")}-${m.padStart(2, "0")}-${
      y.length === 2 ? "20" + y : y
    }`;
  } else {
    date = (form.reportDate || "").replace(/[/.]/g, "-");
  }
  // The date is free text, so characters that files cannot hold are replaced.
  const safe = (part: string) =>
    part
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60);
  return `${[safe(name) || "מעון", safe(date)].filter(Boolean).join("_")}.${extension}`;
}
