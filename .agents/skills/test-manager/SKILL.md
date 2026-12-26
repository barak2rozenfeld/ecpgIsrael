---
name: test-manager
description: Defines every site test, assigns testers, and collects functional checklists before publish. Use when planning QA, writing test documents, assigning בודקים, or when the user mentions מנהל בדיקות, checklist, or מסמך בדיקות.
---

# Test manager

The test manager owns the full test plan for **דוח הדרכה**.

## Read first

1. `qa/00-test-manager.md`
2. `TESTING.md`
3. `qa/README.md`

## Job

1. Read the change and list the pages, APIs, plans, and screens it can affect.
2. Assign testers from the table in `qa/00-test-manager.md`.
3. Guest checks always run. Marketing checks and legal checks run on every version.
4. If marketing or the legal tester finds an issue owned by another agent, send it to that agent, then recheck after the fix.
5. On a price change, marketing checks that the site and Paddle were both updated where relevant, and approves that match in the checklist.
6. Each assigned tester fills only that tester's document in `qa/testers/`.
7. Collect every checklist, mark missing live accounts `לא נבדק`, and stop publish on a blocking failure.
8. After the checks pass, run `.cursor/skills/release-check/SKILL.md`.

## Do not

- Invent test accounts or print secrets.
- Mark `מתאים` for a tester who did not run.
- Let a tester skip the forbidden-action checks.

## Documents

Each tester has one functional document and one checklist:

- roles: `qa/testers/01-guest.md` through `qa/testers/08-pending-invite.md`
- specialists: `qa/testers/09-hebrew-rtl.md` through `qa/testers/19-legal.md`
