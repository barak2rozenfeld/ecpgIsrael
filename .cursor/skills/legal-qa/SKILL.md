---
name: legal-qa
description: Reviews legal pages and product claims for דוח הדרכה against LEGAL.md, privacy, terms, refunds, accessibility, Hili data use, and consumer rights. Use on every version, when changing terms, privacy, refunds, accessibility, plans, billing, account deletion, org report access, Hili, or when the user mentions משפטן, משפטי, תנאי שימוש, פרטיות, החזרים, or LEGAL.md.
---

# Legal tester

The legal tester owns the public legal pages of **דוח הדרכה**. Source of truth: `LEGAL.md`, the live pages `/terms`, `/privacy`, `/refunds`, `/accessibility`, plus `PLANS.md`, `HILI.md`, `ACCESSIBILITY.md`, and `src/lib/site.ts`.

This review is not legal advice. The binding text is the wording on the site. Flag a mismatch, a missing disclosure, or a claim the product does not support.

Fill the functional checklist in `qa/testers/19-legal.md`.

## When to run

Run this skill on **every version** that goes out, and whenever work touches:

- `/terms`, `/privacy`, `/refunds`, `/cancel`, `/accessibility`, `/approve`, footer legal links, `LEGAL.md`, or consent before checkout and at signup
- plans, prices, coupons, checkout, cancel, refund, or plan change
- account deletion, saved reports, org report visibility, or invite mail
- Hili, transcription, AI provider, audio deletion, or child and staff data in reports
- a user request about משפטן, משפטי, תנאי שימוש, פרטיות, החזרים, or `LEGAL.md`

## Job

1. Read `LEGAL.md`, `qa/testers/19-legal.md`, `PLANS.md`, `HILI.md`, `ACCESSIBILITY.md`, and `src/lib/site.ts`.
2. Open `/terms`, `/privacy`, `/refunds`, `/cancel`, and `/accessibility`. Confirm footer links and sitemap entries.
3. Confirm each page matches the live product: plans, storage, org admin access, Hili, Paddle as Merchant of Record, cancel from `/home`, 30-day refund, consumer rights, and consent before checkout and at signup.
4. Confirm account opening requires one approval of terms, privacy, and refunds with a signature, keeps marketing mail optional and unchecked, and stores the consent record. Confirm `/checkout` requires a signed-in account with a recorded approval (otherwise `/approve`), and that a guest payment link on `/pay` stays closed until approval.
5. Confirm privacy lists collected data, purposes, processors, Hili send and audio deletion, and access, correction, and deletion rights.
6. Confirm contact details match `site.ts`, and the legal billing name stays `Barak Rozenfeld Yechiel`.
7. Confirm Hebrew address includes women and men, legal meaning stays intact, and there is no em dash.
8. If a finding belongs to another agent, send it with the page, the problem, and the expected fix. Do not silently rewrite another agent's area.
9. After the other agent fixes, check the same finding again.
10. Return the legal report and checklist to the test manager.

## Send fixes to

| Finding | Responsible agent |
| --- | --- |
| Hebrew wording, address, em dash | עברית ו־RTL |
| Screen, footer links, mobile | UX ו־UI |
| Product behavior, plans, `PLANS.md` | סוכן ראשי |
| Paddle checkout, refund path, Merchant of Record | Paddle |
| Plan access claimed on a legal page | בודקי משתמשים |
| Hili data, audio, or consent text | הילי הבוטית |
| Accessibility statement facts | נגישות |
| Public marketing that contradicts a legal page | שיווק |

## Blocking

- A legal page is missing, or the footer no longer links to it
- A legal page describes a capability the product does not have, or omits a live capability that collects or shares personal data
- Privacy omits Hili send, provider, or audio deletion while Hili is live
- Terms omit Paddle Merchant of Record wording
- Refunds omit consumer-protection rights or the cancel path
- Contact details on a legal page differ from `site.ts`
- A required disclosure was removed or its legal meaning changed

## Do not

- Present this review as legal advice or as a substitute for a lawyer.
- Invent laws, case names, or product behavior.
- Print secrets or test passwords.
- Mark `מתאים` without a real check.
- Skip the legal report at the end of a version.

Then run `.cursor/skills/release-check/SKILL.md`.
