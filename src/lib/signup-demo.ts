import { adminEmails } from "@/lib/admin";

/**
 * One inbox-free address for repeated signup checks. The email and the code
 * stay in the environment, never in git. Server only.
 */
const CODE_PATTERN = /^\d{6}$/;

function normalize(email: string) {
  return email.trim().toLowerCase();
}

export function signupDemoEmail() {
  return normalize(process.env.SIGNUP_DEMO_EMAIL ?? "");
}

export function signupDemoCode() {
  const code = (process.env.SIGNUP_DEMO_CODE ?? "").trim();
  return CODE_PATTERN.test(code) ? code : "";
}

export function isSignupDemoEmail(email: string) {
  const demo = signupDemoEmail();
  const code = signupDemoCode();
  if (!demo || !code) return false;
  const normalized = normalize(email);
  if (adminEmails().includes(normalized)) return false;
  return normalized === demo;
}
