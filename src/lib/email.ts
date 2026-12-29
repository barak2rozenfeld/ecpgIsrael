import { Resend } from "resend";
import { site } from "@/lib/site";

/**
 * Transactional email, outside Supabase Auth's own mail. Used for messages
 * Supabase does not send, like a signup-success notice. Needs RESEND_API_KEY
 * and EMAIL_FROM (a verified sending address on the Resend domain).
 */
export function isEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

let client: Resend | null = null;
function resendClient() {
  if (!client) client = new Resend(process.env.RESEND_API_KEY);
  return client;
}

/**
 * Returns false when the message was not sent. Nothing is thrown, so a mail
 * problem never breaks an action, and a caller that depends on the message
 * checks the result.
 */
export async function sendEmail(options: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  attachments?: { filename: string; content: Buffer }[];
}) {
  if (!isEmailConfigured()) {
    console.warn("Email not sent (RESEND_API_KEY or EMAIL_FROM missing):", options.subject);
    return false;
  }
  try {
    const { error } = await resendClient().emails.send({
      from: `${site.name} <${process.env.EMAIL_FROM}>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
      replyTo: options.replyTo,
      attachments: options.attachments,
    });
    if (error) {
      console.error("Email send failed:", error.message);
      return false;
    }
    return true;
  } catch (error) {
    console.error("Email send failed:", (error as Error).message);
    return false;
  }
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** A report that a signed-in user sends from the site. A reply goes to that user. */
export async function sendReportEmail(options: {
  to: string;
  senderEmail: string;
  kindergartenName: string;
  reportDate: string;
  filename: string;
  pdf: Buffer;
}) {
  const name = options.kindergartenName.replace(/^מעון\s+/, "");
  const date = options.reportDate ? ` מתאריך ${options.reportDate}` : "";
  return sendEmail({
    to: options.to,
    replyTo: options.senderEmail,
    subject: `דוח הדרכה למעון ${name}${date}`,
    attachments: [{ filename: options.filename, content: options.pdf }],
    html: `
      <div dir="rtl" style="font-family: Arial, Helvetica, sans-serif; font-size: 16px; color: #1e1b2e; line-height: 1.7;">
        <p>שלום,</p>
        <p>מצורף דוח ההדרכה למעון ${escapeHtml(name)}${escapeHtml(date)}, בקובץ PDF.</p>
        <p>הדוח נשלח דרך האתר ${site.name} לבקשת
          <span dir="ltr">${escapeHtml(options.senderEmail)}</span>.
          תשובה להודעה הזאת תגיע לכתובת הזאת.</p>
        <p>בברכה,<br />${site.name}</p>
      </div>
    `,
  });
}

/** A link to choose a new password. It works once, on any device. */
export async function sendPasswordResetEmail(options: { to: string; link: string }) {
  return sendEmail({
    to: options.to,
    subject: `בחירת סיסמה חדשה ל${site.name}`,
    html: `
      <div dir="rtl" style="font-family: Arial, Helvetica, sans-serif; font-size: 16px; color: #1e1b2e; line-height: 1.7;">
        <p>שלום,</p>
        <p>ביקשו לבחור סיסמה חדשה לחשבון שלך ב${site.name}.</p>
        <p><a href="${options.link}" style="display: inline-block; background: #6d28d9; color: #ffffff; padding: 12px 24px; border-radius: 12px; font-weight: bold; text-decoration: none;">לבחירת סיסמה חדשה</a></p>
        <p>הקישור עובד פעם אחת, לזמן מוגבל.</p>
        <p>אם לא ביקשת, אפשר להתעלם מהמייל הזה. הסיסמה לא תשתנה.</p>
        <p>בברכה,<br />${site.name}</p>
      </div>
    `,
  });
}

/** The code that proves control of the inbox, typed on the signup screen. */
export async function sendSignupCodeEmail(options: { to: string; code: string }) {
  return sendEmail({
    to: options.to,
    subject: `${options.code} הוא קוד האימות ל${site.name}`,
    html: `
      <div dir="rtl" style="font-family: Arial, Helvetica, sans-serif; font-size: 16px; color: #1e1b2e; line-height: 1.7;">
        <p>שלום,</p>
        <p>זה קוד האימות ל${site.name}:</p>
        <p dir="ltr" style="font-size: 32px; font-weight: bold; letter-spacing: 8px; margin: 16px 0;">${options.code}</p>
        <p>אפשר להקליד אותו בעמוד שבו ביקשת אותו. הוא תקף ל־15 דקות.</p>
        <p>אפשר להתעלם מהמייל הזה, אם לא ביקשת קוד.</p>
        <p>בברכה,<br />${site.name}</p>
      </div>
    `,
  });
}

/** Sent right after an account is created, since no confirmation link is used. */
export async function sendSignupSuccessEmail(options: { to: string; fullName: string }) {
  const firstName = options.fullName.trim().split(/\s+/)[0] || "";
  await sendEmail({
    to: options.to,
    subject: `ברוכות וברוכים הבאים ל${site.name}`,
    html: `
      <div dir="rtl" style="font-family: Arial, Helvetica, sans-serif; font-size: 16px; color: #1e1b2e; line-height: 1.7;">
        <p>שלום ${firstName ? firstName : ""},</p>
        <p>החשבון ב${site.name} נפתח. כדי למלא דוח צריך מנוי פעיל או שיוך לארגון. אם התשלום כבר בוצע, אין צורך לשלם שוב.</p>
        <p>אפשר להתחבר בכל עת בכתובת
          <a href="https://ecpgisrael.space/login">ecpgisrael.space/login</a>.
        </p>
        <p>בברכה,<br />${site.name}</p>
      </div>
    `,
  });
}
