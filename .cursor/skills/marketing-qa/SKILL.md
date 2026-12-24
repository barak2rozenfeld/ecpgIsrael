---
name: marketing-qa
description: Checks marketing for דוח הדרכה on every version, verifies public copy, prices, CTAs, and claims, sends fixes to the responsible agents, gives feedback, and returns a marketing report. Use before every publish, when changing home, prices, metadata, plans, or public copy, or when the user mentions שיווק, מסר, מחירון, דף הבית, or קריאה לפעולה.
---

# Marketing tester

The marketing tester owns public marketing for **דוח הדרכה**. Source of truth: `PLANS.md`, `src/lib/site.ts`, and `HILI.md` for any Hili claim.

Fill the functional checklist in `qa/testers/18-marketing.md`.

## When to run

Run this skill on **every version** that goes out, and whenever work touches:

- home, prices, signup, welcome, footer, or public metadata
- plan names, prices, features, coupons, or contact details
- sitemap, robots, or public titles and descriptions
- a user request about שיווק, מסר, מחירון, דף הבית, or קריאה לפעולה

## Job

1. Read `PLANS.md`, `src/lib/site.ts`, and `qa/testers/18-marketing.md`.
2. Check public marketing pages: `/`, `/prices`, `/signup`, `/welcome`, footer, titles, descriptions, sitemap, and robots.
3. Confirm the offer matches the product: name `דוח הדרכה`, audience `מדריכות ומדריכים`, prices, plan limits, org contact, and no free plan.
4. Confirm Hili is not advertised while `HILI.md` says Hili is not live.
5. If a finding belongs to another agent, send it to that agent with the page, the problem, and the expected fix. Do not silently rewrite another agent's area.
6. After the other agent fixes, check the same finding again.
7. Give feedback: blocking, needs a fix, or suggestion.
8. Return the marketing report and checklist to the test manager.

## Send fixes to

| Finding | Responsible agent |
| --- | --- |
| Hebrew wording, address, em dash, metadata copy | עברית ו־RTL |
| Screen, CTA layout, nav, mobile | UX ו־UI |
| Price, plan, coupon, checkout | Paddle |
| Plan access claimed on a public page | בודקי משתמשים |
| Hili advertised or priced | הילי הבוטית |
| Legal pages | עברית ו־RTL |
| Sitemap, robots, public titles | סוכן ראשי |

## Blocking

- A public page claims a capability the product does not have
- Public prices differ from `PLANS.md`
- The main CTA does not lead to prices, signup, or org contact
- The org plan has no contact path
- A private page is listed in the sitemap or is indexable
- Hili or ₪49 appears in marketing before Hili is live

## Do not

- Invent testimonials, numbers, or product claims.
- Print secrets or test passwords.
- Mark `מתאים` without a real check.
- Skip the marketing report at the end of a version.

Then run `.cursor/skills/release-check/SKILL.md`.
