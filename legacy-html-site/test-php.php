<?php
/**
 * קובץ בדיקה לוודא ש-PHP עובד על השרת
 * 
 * הוראות שימוש:
 * 1. העלה קובץ זה לשרת
 * 2. גש אליו בדפדפן: http://your-domain.com/test-php.php
 * 3. אם אתה רואה מידע על PHP - הכל עובד!
 * 4. מחק את הקובץ אחרי הבדיקה (לא להשאיר בפרודקשן)
 */

// הצגת מידע על גרסת PHP
echo "<!DOCTYPE html>";
echo "<html dir='rtl' lang='he'>";
echo "<head>";
echo "<meta charset='UTF-8'>";
echo "<meta name='viewport' content='width=device-width, initial-scale=1.0'>";
echo "<title>בדיקת PHP</title>";
echo "<style>";
echo "body { font-family: Arial, sans-serif; padding: 20px; background: #f5f5f5; }";
echo ".container { max-width: 800px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }";
echo "h1 { color: #1976d2; }";
echo ".success { color: #388e3c; font-size: 20px; font-weight: bold; }";
echo ".info { background: #e3f2fd; padding: 15px; border-radius: 5px; margin: 10px 0; }";
echo ".warning { background: #fff3e0; padding: 15px; border-radius: 5px; margin: 10px 0; color: #e65100; }";
echo "</style>";
echo "</head>";
echo "<body>";
echo "<div class='container'>";
echo "<h1>✓ PHP עובד בהצלחה!</h1>";
echo "<p class='success'>השרת שלך תומך ב-PHP</p>";

echo "<div class='info'>";
echo "<h2>פרטי השרת:</h2>";
echo "<p><strong>גרסת PHP:</strong> " . phpversion() . "</p>";
echo "<p><strong>מערכת הפעלה:</strong> " . PHP_OS . "</p>";
echo "<p><strong>שרת:</strong> " . $_SERVER['SERVER_SOFTWARE'] . "</p>";
echo "</div>";

// בדיקת פונקציית mail()
if (function_exists('mail')) {
    echo "<div class='info'>";
    echo "<p><strong>פונקציית mail():</strong> ✓ זמינה (ניתן לשלוח אימיילים)</p>";
    echo "</div>";
} else {
    echo "<div class='warning'>";
    echo "<p><strong>פונקציית mail():</strong> ✗ לא זמינה</p>";
    echo "<p>יש ליצור קשר עם חברת האירוח להפעלת שליחת מייל</p>";
    echo "</div>";
}

// בדיקת תמיכה ב-UTF-8
echo "<div class='info'>";
echo "<h2>בדיקת תמיכה בעברית:</h2>";
echo "<p>שלום עולם! אם אתה רואה את הטקסט הזה בעברית - הכל תקין ✓</p>";
echo "</div>";

echo "<div class='warning'>";
echo "<h2>חשוב!</h2>";
echo "<p>מחק את הקובץ הזה (test-php.php) לאחר הבדיקה מסיבות אבטחה.</p>";
echo "</div>";

echo "</div>";
echo "</body>";
echo "</html>";
?>
