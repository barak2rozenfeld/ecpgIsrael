# התקנה והרצה: דוח הדרכה

המסמך הזה מסביר איך להרים את האתר במחשב, לחבר את השירותים, ולפרסם.

## 1. התקנה

צריך Node.js ו־npm.

```powershell
cd "C:\Claude projects\espgisrael"
npm install
```

## 2. מפתחות

מעתיקים את `.env.local.example` לקובץ `.env.local`, וממלאים ערכים.

הקובץ `.env.local` נשאר רק במחשב. מעלים ל־Git רק את קבצי התבנית, בלי מפתחות.

המשתנים העיקריים:

| משתנה | תפקיד |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | כתובת פרויקט Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | מפתח ציבורי של Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | מפתח שרת של Supabase |
| `ADMIN_EMAIL` | אימיילים שיכולים לפתוח את `/manage`, מופרדים בפסיק |
| `TEST_EMAILS` | אימיילים של חשבונות בדיקה לסימון בניהול, מופרדים בפסיק |
| `SIGNUP_DEMO_EMAIL` | אימייל אחד שאפשר לפתוח איתו חשבון שוב ושוב, כולל הזנת הפרטים. נשאר בסביבה ולא נכנס ל־Git |
| `SIGNUP_DEMO_CODE` | קוד בן 6 ספרות לאימייל הזה. לא נשלח במייל. נשאר בסביבה ולא נכנס ל־Git |
| `NEXT_PUBLIC_PADDLE_ENV` | `sandbox` לבדיקה, `production` לאתר החי |
| `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` | אסימון קופה חי |
| `NEXT_PUBLIC_PADDLE_SANDBOX_CLIENT_TOKEN` | אסימון קופה לבדיקה |
| `PADDLE_API_KEY` | מפתח שרת חי של Paddle |
| `PADDLE_SANDBOX_API_KEY` | מפתח שרת לבדיקה |
| `PADDLE_WEBHOOK_SECRET` | סוד webhook חי |
| `PADDLE_SANDBOX_WEBHOOK_SECRET` | סוד webhook לבדיקה |
| `OPENAI_API_KEY` | מפתח שרת להילי. לא נכנס לדפדפן |
| `HILI_CHAT_PROVIDER` | `openai` (ברירת מחדל) או `anthropic` לצ'אט של הילי. אין הקלטה באתר. באתר החי: `anthropic` |
| `ANTHROPIC_API_KEY` | מפתח שרת של Claude, כשהצ'אט ב־`anthropic`. לא נכנס לדפדפן |
| `ANTHROPIC_CHAT_MODEL` | ברירת מחדל `claude-haiku-5-5` |

אם חסרים מפתחות Supabase, האתר עדיין עולה, אבל התחברות ושמירה לא יעבדו.

## 3. מסד הנתונים

ב־Supabase פותחים SQL Editor ומריצים לפי הצורך:

1. `supabase/schema.sql`
2. `supabase/paddle.sql`
3. `supabase/admin.sql`
4. קבצי `supabase/fixes-*.sql` אם הפרויקט כבר קיים וחסר עדכון, כולל `fixes-1-7-0.sql` לשימוש הילי, `fixes-1-11-0.sql` לאישורי הרשמה, `fixes-1-12-0.sql` לטלפון ולכרטיס קשר בניהול, ו־`fixes-1-15-0.sql` לאישור לפני תשלום ולתקרה של הילי. את `fixes-1-15-0.sql` מריצים לפני שמעלים את גרסה 1.15.0. לגרסה 1.20.0: `fixes-1-20-0.sql` ואז `fixes-1-20-0-attempts.sql` לפני הפרסום, ו־`fixes-1-20-0-after-deploy.sql` רק אחרי שהגרסה חיה. פתיחת חשבון דורשת את `RESEND_API_KEY` ואת `EMAIL_FROM`

אחרי שינוי במפתחות מפעילים מחדש את השרת המקומי.

## 4. הרצה מקומית

```powershell
cd "C:\Claude projects\espgisrael"
npm run dev
```

פותחים [http://localhost:3000](http://localhost:3000).

לבדיקת תשלום משאירים את `NEXT_PUBLIC_PADDLE_ENV=sandbox`. במצב הזה מופיע סימון שזו סביבת בדיקה, ואין חיוב אמיתי.

## 5. בדיקה לפני פרסום

כל שינוי נבדק לפי [`TESTING.md`](TESTING.md) ולפי חבילת הבדיקות ב־[`qa/README.md`](qa/README.md). מנהל הבדיקות מחלק לכל בודק מסמך ו־checklist, ואז השינוי מתפרסם ל־GitHub.

```powershell
npm run lint
npm run build
```

כדאי לבדוק גם:

- דף הבית והמחירון
- הרשמה וכניסה
- מילוי דוח, הפקת PDF ו־Word, ושליחת דוח במייל (דורש `RESEND_API_KEY` ו־`EMAIL_FROM`)
- האזור שלי
- עמוד הניהול, עם אימייל מנהל
- חסימות לאורח, למסלול בסיסי, ולחשבון שאינו מנהל

## 6. פרסום

האתר החי מתפרסם מ־GitHub אל Vercel.

1. מריצים את הבדיקות ב־[`TESTING.md`](TESTING.md) ואת ה־checklist של כל בודק ב־[`qa/`](qa/README.md).
2. מעדכנים את הגרסה ב־`src/lib/site.ts` וב־`package.json`.
3. מוסיפים את הגרסה בראש [`CHANGELOG.md`](CHANGELOG.md).
4. שומרים ב־Git.
5. מתייגים את הגרסה, למשל `v1.11.1`, ומעלים ל־`origin/master`.
6. מחכים לסיום הבנייה ב־Vercel.
7. בודקים ב־[https://ecpgisrael.space](https://ecpgisrael.space) שהגרסה בפוטר עלתה.

את רשימת הגרסאות רואים ב־GitHub: [Releases](https://github.com/barak2rozenfeld/ecpgIsrael/releases). חזרה לאתר חי קודם נעשית מפריסה קודמת ב־Vercel. חזרה לקוד של גרסה נעשית מתווית Git, בלי למחוק היסטוריה.

תיקון קטן מעלה את המספר האחרון, למשל `1.6.5` ל־`1.6.6`.
יכולת חדשה באתר מעלה את המספר האמצעי, למשל `1.6.6` ל־`1.7.0`.

## 7. כללי עבודה

- שינוי באתר החי נעשה בתיקייה `C:\Claude projects\espgisrael`.
- הקובץ `.env.local` נשאר במחשב.
- מזהי המוצר של סביבת הבדיקה נשארים נפרדים ממזהי החשבון החי.
- ל־Git עולים רק קבצי קוד ותיעוד, בלי סיסמאות ובלי מפתחות.
