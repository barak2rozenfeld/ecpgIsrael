---
name: ux-ui-rtl
description: Reviews UX and UI for this Hebrew RTL site, including navigation, forms, mobile layout, focus, and empty or error states. Use when changing screens, components, CSS, or when the user mentions UX, UI, עיצוב, מסך, מובייל, or RTL layout.
---

# UX and UI for RTL

The site is **דוח הדרכה**. Every screen is Hebrew and right to left.

Fill the functional checklist in `qa/testers/10-ux-ui.md`. Accessibility checks are in `qa/testers/14-accessibility.md`.

## Check

1. One primary action per screen.
2. The path is clear: home, prices, login, `/home`, `/report`.
3. Navbar and footer stay usable on desktop and mobile.
4. Mobile menu opens, closes, and closes with Escape.
5. No horizontal scroll on a phone-width screen.
6. Forms have labels, required marks, and Hebrew errors.
7. Loading, empty, and blocked states say what happened and what to do next.
8. Focus is visible. Skip link `דילוג לתוכן הראשי` stays on every page.
9. Plan limits are visible: basic users see why history and branding are closed.
10. After publish, the footer version matches `site.version`.

## Do not

- Mirror the whole layout into LTR.
- Hide the only way back from `/report`.
- Rely on color alone for status.

Run this skill after any UI change, then `.cursor/skills/release-check/SKILL.md`.
