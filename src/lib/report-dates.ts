/** The date in Israel, also when the device or the server uses another time zone. */
export function israelToday(now = new Date()) {
  return now.toLocaleDateString("he-IL", { timeZone: "Asia/Jerusalem" });
}

export function parseReportDate(value: string) {
  const text = value.trim();
  if (!text) return null;

  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    return Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  }

  const local = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (!local) return null;
  const year = local[3].length === 2 ? Number(`20${local[3]}`) : Number(local[3]);
  return Date.UTC(year, Number(local[2]) - 1, Number(local[1]));
}

export function reportDateInRange(value: string, from: string, to: string) {
  const current = parseReportDate(value);
  const start = parseReportDate(from);
  const end = parseReportDate(to);
  if (from.trim() && start == null) {
    if (!value.includes(from.trim())) return false;
  } else if (start != null && (current == null || current < start)) {
    return false;
  }
  if (to.trim() && end == null) {
    if (!value.includes(to.trim())) return false;
  } else if (end != null && (current == null || current > end)) {
    return false;
  }
  return true;
}
