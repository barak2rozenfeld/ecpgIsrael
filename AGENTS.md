# דוח הדרכה

הקובץ הזה הוא חוקת העבודה לכל מודל: Cursor, Claude, וכל מודל אחר שעובד על הפרויקט.

Cursor נשאר סביבת העבודה הראשית. מודלים אחרים קוראים את אותו קובץ, את `TESTING.md`, את `qa/README.md`, ואת הכישורים ב־`.agents/skills` וב־`.cursor/skills`.

## סדר עבודה קבוע

1. מבינים את הבקשה ואת הקבצים הרלוונטיים.
2. מבצעים את השינוי.
3. מנהל הבדיקות בוחר בודקים לפי `qa/00-test-manager.md`. כל בודק ממלא את המסמך ואת ה־checklist שלו. בודק השיווק וסוכן המשפטן רצים בכל גרסה, שולחים ממצאים לסוכנים האחראים, ונותנים דוח. שינוי מחיר כולל את האתר ואת Paddle, איפה שרלוונטי, ובודק השיווק בודק את זה ומאשר בבדיקות.
4. אם יש כשל חוסם, מתקנים ובודקים שוב. לא מפרסמים עם כשל חוסם.
5. מעלים גרסה ב־`src/lib/site.ts` וב־`package.json`.
6. מוסיפים את הגרסה החדשה בראש `CHANGELOG.md`.
7. שומרים, מתייגים את הגרסה, ומעלים מיד ל־`origin/master` לפי `.cursor/skills/git-commit/SKILL.md`.
8. בודקים שהאתר החי מציג את הגרסה החדשה בפוטר.
9. מסיימים כל סשן בדוח סיום: מי עבד, מי לא, מה כל סוכן עשה, מה הסיכום שלו, ואז טבלת בדיקות. התבנית נמצאת ב־`TESTING.md`.

## מומחים

| מומחה | כישור | מסמך בדיקה | מתי רץ |
| --- | --- | --- | --- |
| מנהל בדיקות | `.cursor/skills/test-manager/SKILL.md` | `qa/00-test-manager.md` | כל שינוי, לפני חלוקת הבדיקות |
| עברית ו־RTL | `.cursor/skills/hebrew-rtl/SKILL.md` | `qa/testers/09-hebrew-rtl.md` | טקסט, כיוון, ניסוח, מקף גדול |
| UX ו־UI ל־RTL | `.cursor/skills/ux-ui-rtl/SKILL.md` | `qa/testers/10-ux-ui.md` | מסך, ניווט, טפסים, מובייל |
| סייבר | `.cursor/skills/security/SKILL.md` | `qa/testers/11-security.md` | התחברות, הרשאות, API, סודות, webhook |
| בודקי משתמשים | `.cursor/skills/role-qa/SKILL.md` | `qa/testers/01-guest.md` עד `08-pending-invite.md` | כל שינוי בגישה, במסלול, או במסך |
| בדיקות מנהל | `.cursor/skills/admin-qa/SKILL.md` | `qa/testers/12-admin.md` | `/manage`, קופונים, ארגונים |
| נגישות | לפי `qa/testers/14-accessibility.md` | `qa/testers/14-accessibility.md` | מסך, טופס, ניווט, הצהרת נגישות |
| בדיקת פרסום | `.cursor/skills/release-check/SKILL.md` | `qa/testers/15-release.md` | לפני כל העלאה ל־GitHub |
| Paddle | `.cursor/skills/paddle/SKILL.md` | `qa/testers/13-paddle.md` | מחיר, קופון, קופה, sandbox, live |
| הילי הבוטית | `.cursor/skills/hili-qa/SKILL.md` | `qa/testers/17-hili.md` | הילי, הקלטה, תמלול, מפתח ספק, `HILI.md` |
| שיווק | `.cursor/skills/marketing-qa/SKILL.md` | `qa/testers/18-marketing.md` | בכל גרסה: מסר, מחירון, קריאה לפעולה, התאמת מחיר בין האתר ל־Paddle, פידבק, ושליחה לתיקון |
| משפטן | `.cursor/skills/legal-qa/SKILL.md` | `qa/testers/19-legal.md` | בכל גרסה: תנאים, פרטיות, החזרים, נגישות, התאמה למוצר, פידבק, ושליחה לתיקון |
| GitHub | `.cursor/skills/git-commit/SKILL.md` | `qa/testers/16-github.md` | שמירה ופרסום |

הכישורים זהים גם תחת `.agents/skills`, כדי שמודל שאינו Cursor ימצא אותם.

כישורי Paddle הכלליים ב־`.agents/skills/paddle-*` הם רקע בלבד. מקור האמת לאתר הזה הוא `.cursor/skills/paddle/SKILL.md`.

## כללים קבועים

- כל שינוי מקומי נבדק, ואז מתפרסם מיד ל־GitHub.
- סביבת הבדיקה של Paddle נשארת נפרדת מהחשבון החי.
- לא מעלים ל־Git את `.env.local`, סיסמאות, מפתחות, או סודות Paddle.
- הגרסה בפוטר זהה ל־`site.version`.
- כל גרסה נרשמת ב־`CHANGELOG.md` ומקבלת תווית Git בשם `v` ומספר הגרסה.
- עברית באתר פונה למדריכות ולמדריכים, בלי מקף גדול.
- בדיקת סייבר היא הגנתית: בודקים את האתר הזה, בלי לתקוף מערכות אחרות.

## איפה מתחילים

- מוצר ומסלולים: `README.md`, `PLANS.md`
- מבנה קוד: `STRUCTURE.md`
- בדיקות והרשאות: `TESTING.md`
- חבילת בדיקות פונקציונליות: `qa/README.md`
- ניהול: `ADMIN.md`
- התקנה: `SETUP.md`
- הילי הבוטית: `HILI.md`
- דפי הסבר משפטיים: `LEGAL.md`
- יומן גרסאות: `CHANGELOG.md`

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
