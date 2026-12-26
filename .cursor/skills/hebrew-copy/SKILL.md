---
name: hebrew-copy
description: Reviews and rewrites site Hebrew so it is standard, has no em dash, and addresses both women and men. Use when editing page copy, UI text, metadata, emails, or when the user mentions עברית, מקף גדול, ניסוח, מדריכות, מדריכים, or לשון פנייה.
---

# Hebrew copy

This skill now runs together with `.cursor/skills/hebrew-rtl/SKILL.md`.

The site is **דוח הדרכה**. User-facing Hebrew must be standard and suitable for women and men.

## When to run

Run this skill when changing visible Hebrew, reviewing a page, or when the user asks to fix wording, gender, or punctuation. After a copy change, pass every user-facing page, not only the page that was edited.

## Rules

1. No em dash `—` and no en dash `–` in user-facing text. Use a comma, colon, period, or a short sentence.
2. Address both women and men. Do not write only feminine forms such as מדריכות, בוחרות, נרשמות, ממלאות, מוכנות, שילמתן, נסי, הזיני, אשרי. Do not write only masculine forms such as מדריך, בעל החשבון, המשתמש, אליך, שלך, לך, פנו, נתקלתם.
3. Prefer nouns, infinitives, and impersonal phrasing:
   - `אפשר למלא דוח`
   - `בחירת מסלול ותשלום`
   - `אם כבר שולם, אפשר להירשם`
4. When naming the audience, write `מדריכות ומדריכים`.
5. Keep legal meaning intact on terms, privacy, refunds, and accessibility pages.
6. Keep button labels short. Prefer infinitive or noun labels: `להרשמה`, `כניסה`, `התחלה`.
7. Loading labels use a noun: `טעינה`, `שמירה`, `בדיקת הקוד`.
8. After copy changes, run Hebrew and RTL checks, then `.cursor/skills/release-check/SKILL.md`.

## Page pass

For each user-facing page, including metadata, placeholders, errors, loading text, and aria labels:

1. Read the visible strings.
2. Replace feminine-only and masculine-only address.
3. Remove `—` and `–`.
4. Read the page again and confirm the Hebrew still sounds natural.

Pages to cover: `/`, `/prices`, `/login`, `/signup`, `/welcome`, `/home`, `/history`, `/report`, `/account`, `/forgot-password`, `/reset-password`, `/pay`, `/approve`, `/terms`, `/privacy`, `/refunds`, `/cancel`, `/unsubscribe`, `/accessibility`, `/org`, `/manage`.

## Examples

- Bad: `מוכנות ליצור את הדוח הראשון?`
- Good: `אפשר ליצור עכשיו את הדוח הראשון.`

- Bad: `משתפות את הדוח ישירות לקבוצה.`
- Good: `אפשר לשתף את הדוח ישירות לקבוצה.`

- Bad: `הטופס והדוח — הכול בעברית.`
- Good: `הטופס והדוח כתובים בעברית.`

- Bad: `נשלח אליך מייל אימות.`
- Good: `נשלח מייל אימות לכתובת האימייל.`
