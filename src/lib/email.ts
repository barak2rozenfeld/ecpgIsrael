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
