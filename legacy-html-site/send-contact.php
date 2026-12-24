<?php
// הגדרות בסיסיות
header('Content-Type: text/html; charset=utf-8');
error_reporting(E_ALL);
ini_set('display_errors', 0);

// כתובת האימייל שאליה יישלחו הפניות
$to_email = "ecpg.israel@gmail.com";

// בדיקה שהטופס נשלח בשיטת POST
if ($_SERVER["REQUEST_METHOD"] == "POST") {
    
    // קבלת הנתונים מהטופס וניקוי
    $name = isset($_POST['name']) ? strip_tags(trim($_POST['name'])) : '';
    $email = isset($_POST['email']) ? filter_var(trim($_POST['email']), FILTER_SANITIZE_EMAIL) : '';
    $phone = isset($_POST['phone']) ? strip_tags(trim($_POST['phone'])) : '';
    $message = isset($_POST['message']) ? strip_tags(trim($_POST['message'])) : '';
    
    // בדיקת שדות חובה
    if (empty($name) || empty($email) || empty($message)) {
        echo '<!DOCTYPE html>
<html dir="rtl" lang="he">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>שגיאה</title>
    <style>
        body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background-color: #f5f5f5; }
        .message { background: white; padding: 30px; border-radius: 10px; max-width: 500px; margin: 0 auto; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .error { color: #d32f2f; }
        .button { display: inline-block; margin-top: 20px; padding: 10px 30px; background: #1976d2; color: white; text-decoration: none; border-radius: 5px; }
    </style>
</head>
<body>
    <div class="message">
        <h2 class="error">שגיאה</h2>
        <p>אנא מלא את כל השדות הנדרשים: שם, אימייל והודעה.</p>
        <a href="javascript:history.back()" class="button">חזור לטופס</a>
    </div>
</body>
</html>';
        exit;
    }
    
    // בדיקת תקינות כתובת אימייל
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        echo '<!DOCTYPE html>
<html dir="rtl" lang="he">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>שגיאה</title>
    <style>
        body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background-color: #f5f5f5; }
        .message { background: white; padding: 30px; border-radius: 10px; max-width: 500px; margin: 0 auto; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .error { color: #d32f2f; }
        .button { display: inline-block; margin-top: 20px; padding: 10px 30px; background: #1976d2; color: white; text-decoration: none; border-radius: 5px; }
    </style>
</head>
<body>
    <div class="message">
        <h2 class="error">שגיאה</h2>
        <p>כתובת האימייל אינה תקינה.</p>
        <a href="javascript:history.back()" class="button">חזור לטופס</a>
    </div>
</body>
</html>';
        exit;
    }
    
    // בניית תוכן האימייל
    $subject = "פנייה חדשה מאתר איגוד המדריכות החינוכיות";
    
    $email_content = "התקבלה פנייה חדשה מאתר איגוד המדריכות החינוכיות\n\n";
    $email_content .= "פרטי השולח:\n";
    $email_content .= "----------------\n";
    $email_content .= "שם: " . $name . "\n";
    $email_content .= "אימייל: " . $email . "\n";
    
    if (!empty($phone)) {
        $email_content .= "טלפון: " . $phone . "\n";
    }
    
    $email_content .= "\nתוכן ההודעה:\n";
    $email_content .= "----------------\n";
    $email_content .= $message . "\n\n";
    $email_content .= "----------------\n";
    $email_content .= "הודעה זו נשלחה אוטומטית מטופס יצירת הקשר באתר\n";
    $email_content .= "תאריך ושעה: " . date('d/m/Y H:i:s') . "\n";
    
    // הגדרת כותרות האימייל
    $headers = "From: " . $name . " <" . $email . ">\r\n";
    $headers .= "Reply-To: " . $email . "\r\n";
    $headers .= "Content-Type: text/plain; charset=UTF-8\r\n";
    $headers .= "X-Mailer: PHP/" . phpversion();
    
    // שליחת האימייל
    if (mail($to_email, $subject, $email_content, $headers)) {
        // הצלחה
        echo '<!DOCTYPE html>
<html dir="rtl" lang="he">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>הודעה נשלחה בהצלחה</title>
    <style>
        body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background-color: #f5f5f5; }
        .message { background: white; padding: 30px; border-radius: 10px; max-width: 500px; margin: 0 auto; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .success { color: #388e3c; }
        .button { display: inline-block; margin-top: 20px; padding: 10px 30px; background: #1976d2; color: white; text-decoration: none; border-radius: 5px; }
    </style>
</head>
<body>
    <div class="message">
        <h2 class="success">✓ ההודעה נשלחה בהצלחה!</h2>
        <p>תודה שפנית אלינו. ניצור איתך קשר בהקדם האפשרי.</p>
        <a href="index.html" class="button">חזור לדף הבית</a>
    </div>
</body>
</html>';
    } else {
        // כשלון
        echo '<!DOCTYPE html>
<html dir="rtl" lang="he">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>שגיאה</title>
    <style>
        body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background-color: #f5f5f5; }
        .message { background: white; padding: 30px; border-radius: 10px; max-width: 500px; margin: 0 auto; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .error { color: #d32f2f; }
        .button { display: inline-block; margin-top: 20px; padding: 10px 30px; background: #1976d2; color: white; text-decoration: none; border-radius: 5px; }
    </style>
</head>
<body>
    <div class="message">
        <h2 class="error">שגיאה</h2>
        <p>מצטערים, אירעה שגיאה בשליחת ההודעה. אנא נסה שוב מאוחר יותר או צור קשר טלפוני.</p>
        <a href="javascript:history.back()" class="button">חזור לטופס</a>
    </div>
</body>
</html>';
    }
    
} else {
    // אם מישהו מנסה לגשת לקובץ ישירות ללא POST
    header("Location: index.html");
    exit;
}
?>
