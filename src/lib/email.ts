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
 * Best-effort send. A failure here never blocks the action that triggered it
 * (signup, payment, ...), so callers should not await this for correctness.
 */
export async function sendEmail(options: { to: string; subject: string; html: string }) {
  if (!isEmailConfigured()) {
    console.warn("Email not sent (RESEND_API_KEY or EMAIL_FROM missing):", options.subject);
    return;
  }
  try {
    const { error } = await resendClient().emails.send({
      from: `${site.name} <${process.env.EMAIL_FROM}>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
    });
    if (error) console.error("Email send failed:", error.message);
  } catch (error) {
    console.error("Email send failed:", (error as Error).message);
  }
}

/**
 * Sent right after signup, before the account can be used. The link proves
 * the signer controls this inbox; clicking it confirms the email and signs
 * the browser in at `/auth/confirm`.
 */
export async function sendSignupConfirmationEmail(options: {
  to: string;
  fullName: string;
  confirmUrl: string;
}) {
  const firstName = options.fullName.trim().split(/\s+/)[0] || "";
  const greeting = firstName ? `שלום ${firstName},` : "שלום,";
  await sendEmail({
    to: options.to,
    subject: `אישור ההרשמה ל${site.name}`,
    html: `
      <div dir="rtl" style="font-family: Arial, Helvetica, sans-serif; font-size: 16px; color: #1e1b2e; line-height: 1.7;">
        <p>${greeting}</p>
        <p>נשאר שלב אחד לפני שהחשבון ב${site.name} נפתח: אישור כתובת האימייל הזו.</p>
        <p>
          <a href="${options.confirmUrl}" style="display: inline-block; background: #6d28d9; color: #ffffff; padding: 12px 24px; border-radius: 999px; text-decoration: none; font-weight: bold;">
            אישור האימייל וכניסה לחשבון
          </a>
        </p>
        <p>אם הכפתור לא נפתח, אפשר להעתיק את הקישור הזה לדפדפן:<br />
          <a href="${options.confirmUrl}">${options.confirmUrl}</a>
        </p>
        <p>אפשר להתעלם מהמייל הזה, אם לא נשלחה בקשת הרשמה כזו.</p>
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
    subject: `ברוכים הבאים ל${site.name}`,
    html: `
      <div dir="rtl" style="font-family: Arial, Helvetica, sans-serif; font-size: 16px; color: #1e1b2e; line-height: 1.7;">
        <p>שלום ${firstName ? firstName : ""},</p>
        <p>ההרשמה ל${site.name} הושלמה בהצלחה, והחשבון פתוח לשימוש.</p>
        <p>אפשר להתחבר בכל עת בכתובת
          <a href="https://ecpgisrael.space/login">ecpgisrael.space/login</a>.
        </p>
        <p>בברכה,<br />${site.name}</p>
      </div>
    `,
  });
}
