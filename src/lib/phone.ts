/**
 * A loose formatter used while someone is still typing, so dashes appear on
 * their own and the field reads like a phone number as it fills in. It never
 * rejects input; {@link normalizePhone} is still the one that decides if the
 * final number is a valid Israeli number.
 */
export function formatPhoneAsYouType(raw: string): string {
  let digits = raw.replace(/[^\d+]/g, "");
  if (digits.startsWith("+972")) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith("972")) digits = `0${digits.slice(3)}`;
  digits = digits.replace(/\D/g, "").slice(0, 10);

  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

export function normalizePhone(raw: string):
  | { ok: true; phone: string }
  | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, phone: "" };

  let digits = trimmed.replace(/[^\d+]/g, "");
  if (digits.startsWith("+972")) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith("972")) digits = `0${digits.slice(3)}`;
  digits = digits.replace(/\D/g, "");

  if (!/^0\d{8,9}$/.test(digits)) {
    return {
      ok: false,
      error: "מספר הטלפון לא תקין. אפשר להשאיר את השדה ריק, או להזין מספר ישראלי.",
    };
  }

  if (digits.length === 10) {
    return { ok: true, phone: `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}` };
  }
  return { ok: true, phone: `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}` };
}

export function normalizeFullName(raw: string):
  | { ok: true; name: string }
  | { ok: false; error: string } {
  const name = raw.trim().replace(/\s+/g, " ");
  if (name.length < 2) {
    return { ok: false, error: "נא למלא שם מלא" };
  }
  if (name.length > 80) {
    return { ok: false, error: "השם ארוך מדי" };
  }
  return { ok: true, name };
}
