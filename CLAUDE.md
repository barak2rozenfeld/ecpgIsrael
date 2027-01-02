# דוח הדרכה

הקובץ הזה מיועד ל־Claude ולכל מודל שעובד מחוץ ל־Cursor.

1. קוראים קודם את [`AGENTS.md`](AGENTS.md).
2. עובדים לפי [`TESTING.md`](TESTING.md) ולפי [`qa/README.md`](qa/README.md). מנהל הבדיקות מגדיר את הבדיקות, וכל בודק ממלא את המסמך שלו.
3. כישורי הפרויקט נמצאים ב־`.agents/skills` וב־`.cursor/skills`.
4. כל שינוי נבדק, ואז מתפרסם מיד ל־GitHub.
5. בודק השיווק וסוכן המשפטן רצים בכל גרסה, שולחים תיקונים לסוכנים האחראים, ומחזירים דוח. שינוי מחיר כולל את האתר ואת Paddle, איפה שרלוונטי, ובודק השיווק בודק את זה ומאשר בבדיקות.

Cursor נשאר סביבת העבודה הראשית. הכללים ב־`.cursor/rules` חלים גם כשעובדים כאן, כי הם מתארים את הפרויקט.

## בדיקה ו־release אוטומטיים

אישור קבוע של בעל הפרויקט: כל בקשה שמשנה קוד מסתיימת בבדיקה ובפרסום, באותו תור, בלי לשאול אם לפרסם.

1. בדיקות לפי [`.cursor/skills/release-check/SKILL.md`](.cursor/skills/release-check/SKILL.md), כולל `npm run lint` ו־`npm run build`.
2. כשל חוסם: מתקנים ובודקים שוב. אם לא ניתן לתקן, לא מפרסמים ומדווחים למה.
3. פרסום לפי [`.cursor/skills/git-commit/SKILL.md`](.cursor/skills/git-commit/SKILL.md): גרסה, `CHANGELOG.md`, commit, push, תג, GitHub Release.
4. בדיקה שהפוטר ב־`https://ecpgisrael.space` מציג את הגרסה החדשה.

בקשה שלא משנה קבצים (שאלה, הסבר, בדיקה בלבד) לא מפרסמת כלום. קבצים שלא קשורים לבקשה לא נכנסים ל־commit.

## כישורים ב־Claude

Claude Code טוען כישורי פרויקט מ־`.claude/skills`. התיקייה לא נשמרת ב־Git, והיא מכילה junctions אל `.cursor/skills` ואל `.agents/skills/paddle-*`. עורכים רק את המקור. אחרי העברה או שכפול של הפרויקט יוצרים את ה־junctions מחדש.
