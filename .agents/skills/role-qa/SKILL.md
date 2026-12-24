---
name: role-qa
description: Tests site access by user role, including guest, unpaid, basic, professional, org member, org admin, and site admin, with allowed and forbidden actions. Use when changing login, plans, reports, history, org, or when the user mentions בודקים, הרשאות, מסלול, or משתמשים.
---

# Role testers

The test manager assigns roles from `qa/00-test-manager.md`. Follow the permission tables in `TESTING.md`. Test the roles the change can affect.

Each role fills one functional document and checklist:

1. Guest: `qa/testers/01-guest.md`
2. Signed in without a plan: `qa/testers/02-unpaid.md`
3. Basic: `qa/testers/03-basic.md`
4. Professional: `qa/testers/04-professional.md`
5. Org team member: `qa/testers/05-org-member.md`
6. Org admin: `qa/testers/06-org-admin.md`
7. Site admin: `qa/testers/07-site-admin.md`
8. Pending org invite: `qa/testers/08-pending-invite.md`

## Roles

1. Guest
2. Signed in without a plan
3. Basic
4. Professional
5. Org team member
6. Org admin
7. Site admin
8. Pending org invite

## How to test

1. Start with guest checks. They need no password.
2. For a signed-in role, use an existing test account only if the user provided one in this chat or a local test note. Never invent credentials, and never print secrets.
3. If no account is available, check the code path and the unauthenticated block, then mark the live signed-in checks `לא נבדק`.
4. For each role, confirm both allowed actions and forbidden actions.
5. A forbidden action that succeeds is blocking.

## Guest checks that always run

- `/` and `/prices` load
- `/report`, `/home`, `/history`, `/org`, `/manage` do not show private data
- `/api/reports` returns 401
- `/api/admin/overview` returns 403

Then run `.cursor/skills/release-check/SKILL.md`.
