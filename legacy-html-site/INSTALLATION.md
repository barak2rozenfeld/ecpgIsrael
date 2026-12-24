# הוראות התקנה והעלאה לשרת 🚀

## דרישות מערכת 📋

### שרת
- Apache / Nginx / כל שרת web
- PHP 5.6+ (אופציונלי - לעתיד)
- תמיכה ב-HTTPS (מומלץ)

### דפדפן
- Chrome / Firefox / Edge / Safari (גרסאות אחרונות)
- JavaScript מופעל
- Cookies מופעלים

---

## התקנה מקומית (למבחן) 💻

### אופציה 1: שרת פשוט עם Python
```bash
# פתח terminal/cmd בתיקיית publicShared
cd publicShared

# הרץ שרת פשוט
python -m http.server 8000

# פתח בדפדפן:
# http://localhost:8000
```

### אופציה 2: שרת פשוט עם PHP
```bash
# פתח terminal/cmd בתיקיית publicShared
cd publicShared

# הרץ שרת PHP
php -S localhost:8000

# פתח בדפדפן:
# http://localhost:8000
```

### אופציה 3: XAMPP / WAMP / MAMP
1. התקן XAMPP/WAMP/MAMP
2. העתק את תיקיית `publicShared` ל-`htdocs` (או `www`)
3. הפעל את Apache
4. פתח בדפדפן: `http://localhost/publicShared`

---

## העלאה לשרת (Production) 🌐

### שלב 1: הכנת הקבצים
1. ודא שכל הקבצים בתיקיית `publicShared`
2. בדוק שהלוגו קיים בתיקיית `logo`
3. בדוק שכל קבצי ה-CSS ב-`css`
4. בדוק שכל קבצי ה-JS ב-`js`

### שלב 2: העלאה ב-FTP
```
1. פתח תוכנת FTP (FileZilla / WinSCP)
2. התחבר לשרת שלך
3. נווט לתיקיית public_html (או www)
4. העלה את כל התוכן של publicShared
5. ודא שההרשאות נכונות (755 לתיקיות, 644 לקבצים)
```

### שלב 3: בדיקה
1. פתח את הדומיין שלך בדפדפן
2. בדוק שהדף הראשי נטען
3. בדוק את כל הדפים
4. בדוק את ה-PDF
5. בדוק את תוסף הנגישות

---

## הגדרות שרת מומלצות ⚙️

### Apache (.htaccess)
צור קובץ `.htaccess` בתיקייה הראשית:

```apache
# Enable GZIP compression
<IfModule mod_deflate.c>
    AddOutputFilterByType DEFLATE text/html text/plain text/xml text/css text/javascript application/javascript
</IfModule>

# Browser caching
<IfModule mod_expires.c>
    ExpiresActive On
    ExpiresByType image/jpg "access plus 1 year"
    ExpiresByType image/jpeg "access plus 1 year"
    ExpiresByType image/gif "access plus 1 year"
    ExpiresByType image/png "access plus 1 year"
    ExpiresByType image/svg+xml "access plus 1 year"
    ExpiresByType text/css "access plus 1 month"
    ExpiresByType application/javascript "access plus 1 month"
</IfModule>

# Security headers
<IfModule mod_headers.c>
    Header set X-Content-Type-Options "nosniff"
    Header set X-Frame-Options "SAMEORIGIN"
    Header set X-XSS-Protection "1; mode=block"
</IfModule>

# Force HTTPS (אם יש לך SSL)
# RewriteEngine On
# RewriteCond %{HTTPS} off
# RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
```

### Nginx (nginx.conf)
```nginx
# GZIP compression
gzip on;
gzip_types text/plain text/css application/json application/javascript text/xml application/xml text/javascript;

# Browser caching
location ~* \.(jpg|jpeg|png|gif|ico|css|js|svg)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
}

# Security headers
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-XSS-Protection "1; mode=block" always;
```

---

## אופטימיזציה 🚀

### 1. דחיסת תמונות
- השתמש ב-TinyPNG או ImageOptim
- דחוס את logo.png
- שמור באיכות 80-85%

### 2. Minify CSS & JS (אופציונלי)
```bash
# התקן cssnano
npm install -g cssnano-cli

# דחוס CSS
cssnano css/style.css css/style.min.css

# עדכן את הקישורים ב-HTML
# style.css -> style.min.css
```

### 3. CDN (אופציונלי)
- העלה את התמונות ל-CDN
- העלה את קבצי CSS/JS ל-CDN
- עדכן את הקישורים

---

## בדיקות אחרי העלאה ✅

### בדיקות בסיסיות
- [ ] הדף הראשי נטען
- [ ] כל הדפים נגישים
- [ ] הלוגו מוצג
- [ ] התפריט עובד
- [ ] הפוטר מוצג

### בדיקות פונקציונליות
- [ ] PDF נוצר בעברית
- [ ] תוסף הנגישות עובד
- [ ] טפסים עובדים
- [ ] כפתור וואטסאפ עובד

### בדיקות ביצועים
- [ ] הדף נטען מהר (מתחת ל-3 שניות)
- [ ] התמונות נטענות
- [ ] אין שגיאות בקונסול

### בדיקות אבטחה
- [ ] HTTPS פעיל (אם יש)
- [ ] אין שגיאות SSL
- [ ] Headers אבטחה מוגדרים

---

## פתרון בעיות נפוצות 🔧

### הדף לא נטען
1. בדוק שהקבצים הועלו
2. בדוק הרשאות (755/644)
3. בדוק שאין שגיאות בקונסול
4. בדוק את ה-error log של השרת

### תמונות לא נטענות
1. בדוק שהתיקייה `logo` קיימת
2. בדוק שהקבצים הועלו
3. בדוק את הנתיבים ב-HTML
4. בדוק הרשאות

### CSS לא עובד
1. בדוק שהתיקייה `css` קיימת
2. בדוק שהקבצים הועלו
3. נקה cache של הדפדפן
4. בדוק את הנתיבים ב-HTML

### JavaScript לא עובד
1. בדוק שהתיקייה `js` קיימת
2. בדוק שהקבצים הועלו
3. פתח קונסול ובדוק שגיאות
4. בדוק שאין חוסם סקריפטים

### PDF לא נוצר
1. בדוק שהספריות נטענות (html2canvas, jsPDF)
2. בדוק את הקונסול לשגיאות
3. בדוק שיש חיבור אינטרנט (לספריות CDN)
4. נסה דפדפן אחר

### תוסף נגישות לא מופיע
1. בדוק שהסקריפט נטען
2. בדוק את הקונסול לשגיאות
3. בדוק שיש חיבור אינטרנט
4. נסה לרענן את הדף

---

## גיבוי 💾

### מה לגבות
- כל תיקיית `publicShared`
- קבצי הגדרות (.htaccess)
- בסיס נתונים (אם יהיה בעתיד)

### תדירות גיבוי
- לפני כל עדכון
- פעם בשבוע (מינימום)
- לפני שינויים גדולים

---

## תחזוקה שוטפת 🔄

### שבועי
- [ ] בדוק שהאתר עובד
- [ ] בדוק שאין שגיאות
- [ ] בדוק את הביצועים

### חודשי
- [ ] עדכן תוכן אם צריך
- [ ] בדוק קישורים שבורים
- [ ] בדוק אבטחה

### שנתי
- [ ] עדכן את השנה בפוטר
- [ ] עדכן את הצהרת הנגישות
- [ ] בדוק תאימות לדפדפנים חדשים

---

## תמיכה 📞

**יש בעיה?**
- אימייל: ecpg.israel@gmail.com
- טלפון: 054-212-8388
- וואטסאפ: https://wa.me/972542128388

---

## סיכום ✨

עכשיו אתה יודע:
- ✅ איך להתקין מקומית
- ✅ איך להעלות לשרת
- ✅ איך לבדוק שהכל עובד
- ✅ איך לפתור בעיות
- ✅ איך לתחזק את האתר

**בהצלחה! 🚀**
