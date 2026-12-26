/**
 * Errors from the browser, Supabase and other services arrive in English.
 * Only a message that was written in Hebrew is shown as it is.
 */
export function hebrewError(error: unknown, fallback: string) {
  const message = (error as Error | null)?.message ?? "";
  return /[\u0590-\u05ff]/.test(message) ? message : fallback;
}
