# בדיקות פונקציונליות: דוח הדרכה

התיקייה הזו היא חבילת הבדיקות של האתר.

מנהל הבדיקות מגדיר את כל הבדיקות, מחלק אחריות, ואוסף את התוצאות.
כל בודק עובד רק לפי המסמך שלו, ומסמן checklist מסודר.

## סדר קריאה

1. [`00-test-manager.md`](00-test-manager.md): תוכנית הבדיקות, חלוקת אחריות, ו־checklist של מנהל הבדיקות.
2. מסמך הבודק הרלוונטי בתיקייה [`testers/`](testers/).
3. [`TESTING.md`](../TESTING.md): הרשאות, סטטוסים, ודוח הסשן.

## הבודקים

| בודק | מסמך | על מה אחראי |
| --- | --- | --- |
| מנהל הבדיקות | [`00-test-manager.md`](00-test-manager.md) | הגדרת כל הבדיקות, חלוקה, איסוף תוצאות, החלטת פרסום |
| אורח | [`testers/01-guest.md`](testers/01-guest.md) | דפים ציבוריים וחסימה בלי התחברות |
| מחובר בלי מסלול | [`testers/02-unpaid.md`](testers/02-unpaid.md) | חשבון בלי מנוי ובלי שיוך לארגון |
| מסלול בסיסי | [`testers/03-basic.md`](testers/03-basic.md) | מילוי דוח, PDF, שיתוף, וחסימת שמירה |
| מסלול מקצועי | [`testers/04-professional.md`](testers/04-professional.md) | שמירה, הדוחות שלי, מעונות, מיתוג |
| צוות ארגוני | [`testers/05-org-member.md`](testers/05-org-member.md) | יכולות מקצועיות ולוח ארגוני מוגבל |
| מנהל ארגון | [`testers/06-org-admin.md`](testers/06-org-admin.md) | הזמנה, הרשאות, ודוחות הצוות |
| מנהל האתר | [`testers/07-site-admin.md`](testers/07-site-admin.md) | כניסה לניהול ויכולות מקצועיות בדוח |
| הזמנה ממתינה | [`testers/08-pending-invite.md`](testers/08-pending-invite.md) | הרשמה ואישור הזמנה לפני גישה לדוח |
| עברית ו־RTL | [`testers/09-hebrew-rtl.md`](testers/09-hebrew-rtl.md) | ניסוח, פנייה, כיוון, מקף גדול |
| UX ו־UI | [`testers/10-ux-ui.md`](testers/10-ux-ui.md) | ניווט, טפסים, מובייל, מצבי מסך |
| סייבר | [`testers/11-security.md`](testers/11-security.md) | בדיקה הגנתית של האתר הזה בלבד |
| בדיקות מנהל | [`testers/12-admin.md`](testers/12-admin.md) | `/manage`, קופונים, ארגונים, API ניהול |
| Paddle | [`testers/13-paddle.md`](testers/13-paddle.md) | מחירון, קופה, קופון, sandbox ו־live |
| נגישות | [`testers/14-accessibility.md`](testers/14-accessibility.md) | מקלדת, תוויות, הצהרת נגישות |
| בדיקת פרסום | [`testers/15-release.md`](testers/15-release.md) | lint, בנייה, גרסה, פוטר חי |
| GitHub | [`testers/16-github.md`](testers/16-github.md) | שמירה, סודות, העלאה ל־`origin/master` |
| הילי הבוטית | [`testers/17-hili.md`](testers/17-hili.md) | אפיון הילי, גישה לפי מסלול, אישור לפני PDF |
| שיווק | [`testers/18-marketing.md`](testers/18-marketing.md) | מסר, מחירון, קריאה לפעולה, התאמת מחיר בין האתר ל־Paddle, פידבק, שליחה לתיקון, ודוח בכל גרסה |
| משפטן | [`testers/19-legal.md`](testers/19-legal.md) | תנאים, פרטיות, החזרים, נגישות, התאמה למוצר, פידבק, שליחה לתיקון, ודוח בכל גרסה |

## כללים לכל הבודקים

- בודקים את האתר הזה בלבד.
- לא ממציאים חשבונות בדיקה, ולא מדפיסים סיסמאות או מפתחות.
- אם אין חשבון מתאים, מסמנים את הבדיקה החיה `לא נבדק`, ובודקים לפחות את החסימה בלי הרשאה.
- פעולה אסורה שהצליחה היא כשל חוסם.
- אין לסמן `מתאים` בלי בדיקה אמיתית.
- בסוף כל סשן ממלאים את שתי הטבלאות ב־`TESTING.md`.
