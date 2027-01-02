import {
  REPORT_COLS,
  REPORT_ROWS,
  emptyReportForm,
  type ReportForm,
} from "@/lib/report-form";

/**
 * Hili never returns a whole report. She returns changes to single fields, and
 * the form that is open right now stays the source of truth.
 *
 * append: add a new line. replace: the user asked to correct the field.
 * clear: the user asked to empty it. fill: only when the field is empty.
 */
export type HiliChange = {
  field: string;
  mode: "append" | "replace" | "clear" | "fill";
  text: string;
};

/** A long dictated visit is usually about 6,000 characters. */
export const HILI_MAX_MESSAGE_CHARS = 12000;

const FIELDS = new Set(Object.keys(emptyReportForm()));
const MODES = new Set(["append", "replace", "clear", "fill"]);
const DETAILS = new Set([
  "kindergartenName",
  "kindergartenAddress",
  "kindergartenSymbol",
  "authority",
  "reportDate",
  "instructorName",
]);
const MAX_TEXT = 8000;

function squash(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function contains(value: string, part: string) {
  return squash(value).includes(squash(part));
}

/**
 * The user asked to correct what is written. Words such as "שינוי" or "במקום"
 * are common in the description of a visit, so they count only together with
 * something that belongs to the report.
 */
const PART = "(?:את |ב)?(?:ה)?(?:שם|תאריך|נוסח|ניסוח|טקסט|משפט|שדה|כתובת|סמל|רשות|מה שכתוב|מה שנכתב|מה שרשום)";
const CORRECTION = new RegExp(
  [
    "(?:^|\\s)(?:תקני|תקנו|תתקני|תשני|שני את|החליפי|תחליפי|טעיתי|התכוונתי)",
    `(?:לתקן|לשנות|להחליף|לעדכן) ${PART}`,
    `(?:יש|הייתה|היתה|זו|זאת) (?:כאן |פה |לי )?טעות|טעות ב${PART}`,
    "לא נכון",
    `${PART} (?:הנכון|הנכונה|הוא בעצם|בעצם)`,
    "^\\s*(?:תיקון|בעצם)",
    "במקום .{1,80}(?:כתבי|תכתבי|לכתוב|רשמי|תרשמי|לרשום|צריך להיות)",
    "(?:כתבי|תכתבי|לכתוב|רשמי|תרשמי|לרשום) .{1,80}במקום",
  ].join("|")
);

export function wantsCorrection(message: string) {
  return CORRECTION.test(message);
}

export function wantsRemoval(message: string) {
  return /מחק|למחוק|הסיר|תסירי|לנקות|תנקי|נקי את|לרוקן|תרוקני|להוריד את|תורידי|הורידי/.test(
    message
  );
}

/** True when the report already has guidance text, staff names, or notes. */
export function hasGuidanceContent(form: ReportForm) {
  if (form.notes?.trim()) return true;
  return REPORT_ROWS.some(
    (row) =>
      form[`${row.key}Staff`]?.trim() ||
      REPORT_COLS.some((col) => form[`${row.key}${col}`]?.trim())
  );
}

/** Nothing was entered yet, apart from the date and the name of the instructor. */
export function isBlankReport(form: ReportForm) {
  return (
    !form.kindergartenName?.trim() &&
    !form.kindergartenAddress?.trim() &&
    !form.kindergartenSymbol?.trim() &&
    !form.authority?.trim() &&
    !hasGuidanceContent(form)
  );
}

/** Keep only the sentences of `text` that `known` does not already contain. */
function newSentences(text: string, known: string[]) {
  // A dot inside a number or a date, such as 12.3, does not end a sentence.
  return (text.match(/[\s\S]+?(?:[.!?]+(?=\s|$)|\n|$)/g) ?? [text])
    .map((part) => part.trim())
    .filter((part) => {
      const bare = part.replace(/[.!?]+$/, "");
      return bare && !known.some((value) => contains(value, bare));
    })
    .join(" ");
}

/**
 * Validate what the model returned, against the current form and what the user
 * asked for. Existing text is replaced or removed only when that was requested.
 */
export function readChanges(
  base: ReportForm,
  input: unknown,
  userMessage = ""
): HiliChange[] {
  if (!Array.isArray(input)) return [];
  const mayReplace = wantsCorrection(userMessage);
  const mayClear = mayReplace || wantsRemoval(userMessage);
  const changes: HiliChange[] = [];
  let form = { ...base };
  for (const item of input.slice(0, 60)) {
    if (!item || typeof item !== "object") continue;
    const { field, mode, text } = item as Record<string, unknown>;
    if (typeof field !== "string" || !FIELDS.has(field)) continue;
    const change: HiliChange = {
      field,
      mode: (typeof mode === "string" && MODES.has(mode)
        ? mode
        : "append") as HiliChange["mode"],
      text: typeof text === "string" ? text.trim().slice(0, MAX_TEXT) : "",
    };
    if (change.mode === "clear" ? !mayClear : !change.text) continue;
    const current = form[field]?.trim() ?? "";
    if (DETAILS.has(field)) {
      if (change.mode === "append") change.mode = "replace";
      // The account name is a default, so it never replaces a typed name.
      if (
        field === "instructorName" &&
        change.mode === "replace" &&
        !mayReplace &&
        !contains(userMessage, change.text)
      ) {
        change.mode = "fill";
      }
      // These details are not shown in the suggestion card, so they replace
      // typed text only when the user said the new value.
      if (
        (field === "kindergartenAddress" ||
          field === "kindergartenSymbol" ||
          field === "authority") &&
        change.mode === "replace" &&
        !mayReplace &&
        !contains(userMessage, change.text)
      ) {
        change.mode = "fill";
      }
    } else if (current && change.mode === "append" && contains(change.text, current)) {
      // The model repeated the existing text and added to it.
      change.mode = "replace";
    } else if (
      current &&
      change.mode === "replace" &&
      !mayReplace &&
      !mayClear &&
      !contains(change.text, current)
    ) {
      change.mode = "append";
      change.text = newSentences(change.text, [current]);
      if (!change.text) continue;
    }
    const next = applyChanges(form, [change]);
    if (next[field] === form[field]) continue;
    changes.push(change);
    form = next;
  }
  return changes;
}

/** If the model returned a full draft anyway, turn it into changes. */
export function changesFromDraft(
  base: ReportForm,
  draft: unknown,
  userMessage = ""
): HiliChange[] {
  if (!draft || typeof draft !== "object" || Array.isArray(draft)) return [];
  return readChanges(
    base,
    Object.entries(draft as Record<string, unknown>).map(([field, text]) => ({
      field,
      mode: "replace",
      text,
    })),
    userMessage
  );
}

export function applyChanges(form: ReportForm, changes: HiliChange[]): ReportForm {
  const next = { ...form };
  for (const { field, mode, text } of changes) {
    const current = next[field]?.trim() ?? "";
    if (mode === "clear") next[field] = "";
    else if (mode === "replace" || !current) next[field] = text;
    else if (mode === "append" && !contains(current, text)) {
      next[field] = `${next[field].trimEnd()}\n${text}`;
    }
  }
  return next;
}

/**
 * Suggestions wait until the user moves them to the form. A field that was
 * edited by hand in the meantime is never overwritten or emptied by them.
 */
export function rebaseChanges(
  form: ReportForm,
  base: ReportForm,
  changes: HiliChange[]
): HiliChange[] {
  return changes.flatMap((change) => {
    const now = form[change.field]?.trim() ?? "";
    if (!now || squash(now) === squash(base[change.field] ?? "")) return [change];
    if (change.mode === "clear") return [];
    if (change.mode !== "replace") return [change];
    if (DETAILS.has(change.field)) return [];
    const text = newSentences(change.text, [base[change.field] ?? "", now]);
    return text ? [{ ...change, mode: "append" as const, text }] : [];
  });
}

/**
 * Drop text that Hili already suggested and the user then edited by hand.
 * The old sentence is still in the conversation, so the model may repeat it.
 */
export function dropEchoes(
  current: ReportForm,
  suggested: Record<string, string>,
  changes: HiliChange[],
  userMessage: string
): HiliChange[] {
  if (wantsCorrection(userMessage)) return changes;
  return changes.flatMap((change) => {
    const before = suggested[change.field];
    const now = current[change.field] ?? "";
    if (!before || change.mode === "clear" || squash(now) === squash(before)) {
      return [change];
    }
    if (DETAILS.has(change.field)) {
      return squash(change.text) === squash(before) ? [] : [change];
    }
    const text = newSentences(change.text, [before, now]);
    return text ? [{ ...change, mode: "append" as const, text }] : [];
  });
}
