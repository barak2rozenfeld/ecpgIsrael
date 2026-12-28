import { adminEmails } from "@/lib/admin";
import type { CrmKind } from "@/lib/crm-labels";
import { isSignupDemoEmail } from "@/lib/signup-demo";

export const CRM_KINDS = ["auto", "tester", "real", "internal"] as const;
export type CrmKindOverride = (typeof CRM_KINDS)[number];
export type { CrmKind };

export function testEmails() {
  return (process.env.TEST_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isCrmKindOverride(value: string): value is CrmKindOverride {
  return (CRM_KINDS as readonly string[]).includes(value);
}

export function resolveCrmKind(
  email: string,
  override: string | null | undefined
): CrmKind {
  const normalized = email.trim().toLowerCase();
  if (adminEmails().includes(normalized)) return "admin";
  if (override === "tester" || override === "real" || override === "internal") {
    return override;
  }
  if (testEmails().includes(normalized) || isSignupDemoEmail(normalized)) return "tester";
  return "real";
}

export function normalizeCrmNote(raw: string) {
  return raw.trim().slice(0, 500);
}
