---
name: security
description: Runs a defensive security review of this site, covering auth, roles, admin APIs, report ownership, secrets, and Paddle webhooks. Use when changing login, access, API routes, admin, billing, or when the user mentions סייבר, אבטחה, הרשאות, or secrets.
---

# Defensive security

Review **דוח הדרכה** only. Check that the current site blocks the wrong user. Do not attack other systems, and do not write exploit steps.

Fill the functional checklist in `qa/testers/11-security.md`.

## Check

1. Secrets stay in `.env.local` and never enter git, client code, or chat.
2. Guest cannot open `/report`, `/home`, `/history`, `/org`, or `/manage`.
3. Signed-in user without a plan cannot fill or save a report.
4. Basic plan cannot save history, brand a report, or load saved kindergartens.
5. A user reads and deletes only their own reports.
6. Org guide cannot invite, change roles, or open another member's report.
7. Org admin cannot open another organization's reports.
8. `/manage` and `/api/admin/*` require an `ADMIN_EMAIL` account.
9. Plan change, cancel, brand, and delete require a signed-in owner.
10. Admin account cannot be deleted from `/home`.
11. Paddle webhook checks source and signature.
12. Live catalog IDs stay out of sandbox, and sandbox IDs stay out of live.
13. Basic, guest, and unpaid accounts cannot use Hili.
14. The AI provider key, if present, stays on the server and never enters client code.
15. The checkout opens only after the terms are approved, also with a `_ptxn` link. `/report`, `/org`, and the Hili APIs stay closed for an account without a recorded approval.

## Report

Mark each failed check `לא מתאים`. A failed access check is blocking: do not publish.

Then run `.cursor/skills/release-check/SKILL.md`.
