---
name: hebrew-rtl
description: Reviews site Hebrew and RTL layout so copy is standard, pages run right to left, and address includes women and men. Use when editing text, layout direction, metadata, emails, or when the user mentions עברית, RTL, מקף גדול, ניסוח, מדריכות, מדריכים, or לשון פנייה.
---

# Hebrew and RTL

The site is **דוח הדרכה**. Pages use `lang="he"` and `dir="rtl"`.

Fill the functional checklist in `qa/testers/09-hebrew-rtl.md`.

## Copy

1. No em dash `—` and no en dash `–` in user-facing text.
2. Address both women and men. Prefer nouns and infinitives.
3. Audience name: `מדריכות ומדריכים`.
4. Keep legal meaning on terms, privacy, refunds, and accessibility.
5. Buttons stay short: `להרשמה`, `כניסה`, `התחלה`.
6. Loading labels are nouns: `טעינה`, `שמירה`, `בדיקת הקוד`.

Follow the examples in `.cursor/skills/hebrew-copy/SKILL.md`.

## RTL

1. Confirm `src/app/layout.tsx` keeps `lang="he"` and `dir="rtl"`.
2. Text, forms, nav, and footer align to the right.
3. Use logical spacing where the code already does, such as `ps`/`pe` or start/end.
4. Phone, email, version, and prices stay readable. Version uses `dir="ltr"`.
5. Icons that mean back or next follow RTL: back points to the right.
6. Do not flip the whole page with a leftover `direction: ltr` on `body`.

## Pages

`/`, `/prices`, `/login`, `/signup`, `/welcome`, `/home`, `/history`, `/report`, `/account`, `/forgot-password`, `/reset-password`, `/pay`, `/approve`, `/terms`, `/privacy`, `/refunds`, `/cancel`, `/unsubscribe`, `/accessibility`, `/org`, `/manage`.

After a copy or direction change, run this skill, then `.cursor/skills/release-check/SKILL.md`.
