---
name: hili-qa
description: Tests Hili, the report-filling assistant, against HILI.md. Use when changing Hili, transcription, the AI provider key, Hili usage monitoring in /manage, topic guardrails, plan access to Hili, or when the user mentions הילי, בוטית, הקלטה, תמלול, or מילוי דוח מהודעה.
---

# Hili tester

Hili is the report-filling assistant for **דוח הדרכה**. The source of truth is `HILI.md`.

Fill the functional checklist in `qa/testers/17-hili.md`.

## When to run

Run this skill when work touches:

- `HILI.md`
- Hili screens, Hili APIs, transcription, the AI provider key, or Hili usage monitoring in `/manage`
- topic guardrails for Hili conversations
- plan access to report filling, if Hili is live or about to ship
- a user request about הילי, בוטית, הקלטה, תמלול, or filling a report from a message

## Job

1. Read `HILI.md`.
2. Decide whether Hili is already live on the site.
3. If Hili is not live, confirm there is no live Hili button, no open Hili API, no exposed provider key, and that the professional price is still ₪39. If Hili is live, confirm the professional price is ₪49 and the pricing page names Hili.
4. If Hili is live, confirm plan access, that Hili appears as a chat avatar after login and outside the report form, typing and recording input, missing-field questions, search and open of the signed-in account's saved reports only, opening the latest saved report when asked, draft review, branding when a logo exists, human approval before PDF, audio deletion, topic guardrails, admin-only usage monitoring, and that the manual form still works.
5. Check forbidden roles: guest, signed in without a plan, basic plan, pending invite.
6. A forbidden action that succeeds is blocking.
7. Return the checklist to the test manager.

## Locked rules

- First version is on the site only. No WhatsApp bot.
- Hili is for professional, organization, and site admin accounts.
- Basic plan keeps the manual form only.
- The provider key stays on the server.
- Do not raise the professional price to ₪49 before Hili works.
- Do not invent report content that was not said.
- Hili may infer field mapping from natural visit language, and the full report can be filled through the chat.
- Hili stays inside guidance-report scope only.
- Hili searches and opens only the signed-in account's saved reports.
- Only site admin can view Hili API usage in `/manage`.

## Do not

- Print API keys or secrets.
- Invent test accounts.
- Mark `מתאים` without a real check.
- Treat WhatsApp as in scope for the first version.

Then run `.cursor/skills/release-check/SKILL.md`.
