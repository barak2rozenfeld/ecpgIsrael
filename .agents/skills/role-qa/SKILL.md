---
name: role-qa
description: Tests site access by user role, including guest, unpaid, basic, professional, org member, org admin, and site admin, with allowed and forbidden actions. Use when changing login, plans, reports, history, org, or when the user mentions בודקים, הרשאות, מסלול, or משתמשים.
---

# Role testers

Follow the permission tables in `TESTING.md`. Test the roles the change can affect.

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
