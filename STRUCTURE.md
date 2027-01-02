# מבנה הקוד: דוח הדרכה

התיקייה הראשית היא `C:\Claude projects\espgisrael`. זה גם שורש Git וגם שורש האתר.

האתר בנוי ב־Next.js עם תיקיית `src`. כל דף הוא תיקייה תחת `src/app`.

## שורש הפרויקט

```
espgisrael/
├── src/app/                  דפים וכתובות API
├── src/components/           רכיבי מסך
├── src/lib/                  לוגיקה משותפת
├── public/                   קבצים סטטיים של Next.js
├── supabase/                 סכמת מסד הנתונים
├── legacy-html-site/         האתר הישן, לעיון ולגיבוי
├── archive/                  גיבוי מהאחסון הקודם
├── middleware.ts             רענון התחברות וכותרות מטמון
├── next.config.ts            הפניות וכותרות
├── package.json              תלויות וגרסה
├── .env.local.example        תבנית מפתחות
├── README.md                 איך האתר עובד
├── SETUP.md                  התקנה והרצה
├── PLANS.md                  מסלולים
├── ADMIN.md                  ניהול
├── LEGAL.md                  דפי הסבר, נבדקים על ידי סוכן המשפטן
├── ACCESSIBILITY.md          נגישות
├── CHANGES.md                יומן שינוי מהאתר הישן
├── CHANGELOG.md              מה השתנה בכל גרסה
├── AGENTS.md                 חוקת עבודה לכל מודל
├── CLAUDE.md                 כניסה ל־Claude ולמודלים אחרים
├── TESTING.md                בודקים, הרשאות, דוח סוכנים ודוח בדיקות
├── HILI.md                   אפיון הילי הבוטית
├── qa/                       מנהל הבדיקות ומסמך פונקציונלי לכל בודק
├── .cursor/skills/           מומחי Cursor
└── .agents/skills/           אותם מומחים למודלים אחרים
```

האתר הישן ב־`legacy-html-site` והגיבוי ב־`archive` אינם חלק מהאתר החי.

## דפים: `src/app`

| תיקייה | כתובת | תפקיד |
| --- | --- | --- |
| `page.tsx` | `/` | דף הבית |
| `prices/` | `/prices` | מחירון |
| `pay/` | `/pay` | המשך תשלום |
| `approve/` | `/approve` | אישור התנאים בחשבון שאין בו אישור רשום |
| `checkout/` | `/checkout` | סיכום ותשלום לחשבון מחובר |
| `checkout/success/` | `/checkout/success` | חזרה מהקופה |
| `welcome/` | `/welcome` | אחרי תשלום: הפעלת המנוי |
| `signup/` | `/signup` | פתיחת חשבון או כניסה עם קוד לאימייל |
| `login/` | `/login` | כניסה |
| `forgot-password/` | `/forgot-password` | שחזור סיסמה |
| `reset-password/` | `/reset-password` | סיסמה חדשה |
| `home/` | `/home` | האזור שלי |
| `report/` | `/report` | מילוי דוח |
| `history/` | `/history` | רשימת דוחות שמורים |
| `history/[id]/` | `/history/...` | צפייה בדוח שמור |
| `account/` | `/account` | מפנה ל־`/home` |
| `org/` | `/org` | לוח ארגוני |
| `org/reports/[id]/` | `/org/reports/...` | דוח של חבר או חברת צוות |
| `manage/` | `/manage` | ניהול האתר |
| `terms/` `privacy/` `refunds/` `accessibility/` | דפי הסבר | |
| `cancel/` | `/cancel` | ביטול עסקה |
| `unsubscribe/` | `/unsubscribe` | הסרה מדיוור מקישור אישי |

## API: `src/app/api`

| נתיב | תפקיד |
| --- | --- |
| `auth/code/send` `auth/code/verify` `auth/code/complete` | קוד לאימייל, כניסה, ופתיחת חשבון |
| `auth/password-reset` | קישור לאיפוס סיסמה, שהאתר שולח בעצמו |
| `checkout` `checkout/activate` `checkout/signature` | פתיחת קופה, הפעלה אחרי תשלום, וחתימה בקישור תשלום |
| `reports` | שמירה וקריאה של דוחות |
| `kindergartens` | מעונות מתוך דוחות קודמים |
| `account/plan` `account/plan-change` `account/cancel` `account/resume` `account/delete` `account/brand` `account/marketing` `account/approve` `account/profile` | חשבון, מסלול, ביטול וחידוש, מחיקה, לוגו, דיוור, אישור התנאים ופרטים |
| `org` `org/members` `org/invites` `org/reports` | ארגון, צוות, הזמנות, דוחות |
| `unsubscribe` | הסרה מדיוור בקישור אישי |
| `hili/status` `hili/chat` `hili/transcribe` | הילי הבוטית: מצב, שיחה ותמלול |
| `admin/overview` `admin/users` `admin/coupons` `admin/orgs` `admin/hili-usage` | ניהול |
| `webhook` | עדכוני מנוי מ־Paddle |
| `version` | גרסת האתר שרצה עכשיו |

יש גם נתיבים מחוץ ל־`api`:

- `src/app/auth/callback`: חזרה ממייל אימות או משחזור סיסמה
- `src/app/auth/signout`: יציאה
- `src/app/account/portal`: מעבר לפורטל המנוי של Paddle

## רכיבים: `src/components`

| קובץ | תפקיד |
| --- | --- |
| `Navbar.tsx` `Footer.tsx` `Logo.tsx` `Background.tsx` | מעטפת האתר |
| `JoinForm.tsx` `AuthForm.tsx` `ForgotPasswordForm.tsx` `ResetPasswordForm.tsx` | קוד לאימייל, התחברות וסיסמה |
| `Pricing.tsx` `PricingSection.tsx` `CheckoutPanel.tsx` `PayCheckout.tsx` `ActivateSubscription.tsx` | מחירון, קופה והפעלה |
| `LegalCheckbox.tsx` `ApproveTerms.tsx` | אישור התנאים בפתיחת חשבון, בקישור תשלום ובחשבון קיים |
| `HiliDemo.tsx` `SampleReport.tsx` `Faq.tsx` | דוגמת הילי, דוח לדוגמה ושאלות נפוצות בדף הבית |
| `HiliNotice.tsx` | הודעה לפני השימוש הראשון בהילי |
| `HebrewValidation.tsx` | הודעות טפסים בעברית |
| `MarketingChoice.tsx` `UnsubscribeButton.tsx` `ResumeSubscriptionButton.tsx` | דיוור, הסרה וחידוש מנוי |
| `ReportDocument.tsx` `ReportPlanTools.tsx` | תצוגת הדוח וכלים לפי מסלול |
| `HiliReportActions.tsx` | הורדה ושליחה של דוח מתוך השיחה עם הילי |
| `HiliAssistant.tsx` `HiliAvatar.tsx` | הילי כשיחה עם אווטאר אחרי התחברות |
| `HistoryReportList.tsx` `HistoryReportView.tsx` | הדוחות שלי |
| `BrandLogoSettings.tsx` | לוגו אישי על הדוח |
| `OrgDashboard.tsx` `OrgInviteBanner.tsx` | ארגון |
| `AdminDashboard.tsx` `AdminOrgPanel.tsx` `AdminHiliUsage.tsx` | ניהול ושימוש הילי |
| `ChangePlanButtons.tsx` `CancelSubscriptionButton.tsx` `DeleteAccountButton.tsx` | שינוי מנוי ומחיקת חשבון |
| `IdleSession.tsx` `DeploymentGuard.tsx` `SandboxBanner.tsx` | יציאה אחרי חוסר פעילות, רענון אחרי פרסום, סימון סביבת בדיקה |

## לוגיקה: `src/lib`

| קובץ או תיקייה | תפקיד |
| --- | --- |
| `site.ts` | שם האתר, יצירת קשר, גרסה |
| `legal.ts` `legal-consent.ts` `checkout-approval.ts` | גרסאות התקנון, שמירת אישורים, והאישור שעובר עם התשלום |
| `tiers.ts` | טקסט המסלולים והמחירים |
| `plan-access.ts` `paid-access.ts` `require-app-access.ts` | מי רשאי להיכנס ומה פתוח בכל מסלול |
| `session.ts` `after-login.ts` `password.ts` `signup-code.ts` `signup-demo.ts` `account-session.ts` `plan-choice.ts` `own-request.ts` `unpaid-registration.ts` | התחברות, סיסמה, קוד אימות ובחירת מסלול |
| `supabase/` | חיבור ל־Supabase בצד הלקוח, בשרת, ובניהול |
| `report-form.ts` `report-doc.ts` `report-pdf.ts` `report-docx.ts` `report-dates.ts` `share-report.ts` | שמירה, טופס, PDF, Word ושיתוף. שליחה במייל: `api/reports/email` ו־`EmailReportDialog.tsx` |
| `hili.ts` `hili-access.ts` `hili-reports.ts` `hili-search.ts` `hili-lookup.ts` `hili-bridge.ts` `hili-long.ts` `hili-recorder.ts` | הילי: ספק, תקרה, טיוטה, חיפוש דוחות שמורים, גשר לטופס, ובדיקת מסלול |
| `kindergartens.ts` | מעונות שמורים |
| `brand-logo.ts` | לוגו על הדוח |
| `paddle.ts` `paddle-*.ts` | קופה, מנוי, קופונים, webhook |
| `org.ts` `org-invite.ts` | ארגון והזמנות |
| `rate-limit.ts` `security-headers.ts` | הגבלת קצב וכותרות הגנה |
| `unsubscribe.ts` | קישור הסרה מדיוור |
| `billing-refresh.ts` `hebrew-error.ts` | רענון מצב מנוי, והודעות שגיאה בעברית |
| `admin.ts` | בדיקת אימייל מנהל |
| `account-delete.ts` | מחיקת חשבון |

## מסד הנתונים: `supabase`

| קובץ | תפקיד |
| --- | --- |
| `schema.sql` | טבלאות בסיס: פרופילים, דוחות, ארגונים |
| `paddle.sql` | לקוחות ומנויים מ־Paddle |
| `admin.sql` | ניהול, קופונים ויומן מחיקות |
| `fixes-*.sql` | עדכונים לפי גרסה, כולל אישורי הרשמה ב־`fixes-1-11-0.sql`, ואישור לפני תשלום ותקרת הילי ב־`fixes-1-15-0.sql`. קוד אימות ותיקון מחיקת חשבון ב־`fixes-1-20-0.sql`, ספירת ניסיונות הקוד ב־`fixes-1-20-0-attempts.sql`, וסגירת פתיחת חשבון בלי קוד ב־`fixes-1-20-0-after-deploy.sql` |
| `live-schema.sql` | צילום של המסד החי, לשחזור |

את הקבצים מריצים ב־Supabase, ב־SQL Editor.

## קבצים שלא עורכים ידנית

- `node_modules/`: חבילות מותקנות
- `.next/`: תוצר הבנייה
- `.env.local`: מפתחות סודיים
