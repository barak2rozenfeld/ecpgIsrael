export const PASSWORD_MIN_LENGTH = 8;

export const PASSWORD_HINT = "לפחות 8 תווים, עם אות ומספר";

export function passwordIssue(password: string) {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return "הסיסמה חייבת להיות לפחות 8 תווים";
  }
  const hasLetter = /[A-Za-z\u0590-\u05FF]/.test(password);
  const hasDigit = /\d/.test(password);
  if (!hasLetter || !hasDigit) {
    return "הסיסמה חייבת לכלול אות ומספר";
  }
  return null;
}
