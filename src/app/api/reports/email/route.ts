import { NextResponse } from "next/server";
import { isEmailConfigured, sendReportEmail } from "@/lib/email";
import { hasLegalApproval } from "@/lib/legal-consent";
import { getPlanFeatures } from "@/lib/plan-access";
import { withinRateLimit } from "@/lib/rate-limit";
import { MAX_EMAIL_PDF_BYTES, reportFileName } from "@/lib/report-form";
import { getUser } from "@/lib/supabase/user";
import { emailIssue } from "@/lib/validate";

/** Reports one account can send in a day. */
const DAILY_LIMIT = 20;

function refuse(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

/** The two free-text details go into the subject, so they are short and on one line. */
function oneLine(value: FormDataEntryValue | null) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").trim().slice(0, 60)
    : "";
}

/** Send a finished PDF to one address. Nothing is stored on the site. */
export async function POST(request: Request) {
  const user = await getUser();
  if (!user?.email) return refuse("יש להתחבר", 401);

  const features = await getPlanFeatures();
  if (features.plan === "none") return refuse("כדי לשלוח דוח במייל צריך מנוי פעיל.", 403);
  if (!(await hasLegalApproval(user.id))) {
    return refuse("לפני שליחת דוח צריך לאשר את תנאי השימוש.", 403);
  }
  if (!isEmailConfigured()) return refuse("שליחת מייל עדיין לא הופעלה.", 503);

  const body = await request.formData().catch(() => null);
  const file = body?.get("file");
  const to = body?.get("to");
  if (!body || !(file instanceof Blob) || typeof to !== "string") {
    return refuse("חסרים פרטים לשליחה.", 400);
  }
  const issue = emailIssue(to);
  if (issue) return refuse(issue, 400);
  if (file.size > MAX_EMAIL_PDF_BYTES) {
    return refuse("הקובץ גדול מדי לשליחה במייל. אפשר להוריד אותו ולצרף אותו להודעה.", 413);
  }
  const pdf = Buffer.from(await file.arrayBuffer());
  if (pdf.subarray(0, 5).toString("latin1") !== "%PDF-") {
    return refuse("אפשר לשלוח רק קובץ PDF של דוח.", 400);
  }

  const allowed = await withinRateLimit({
    scope: "report-email",
    id: user.id,
    windowSeconds: 24 * 60 * 60,
    max: DAILY_LIMIT,
    failClosed: true,
  });
  if (!allowed) {
    return refuse(`אפשר לשלוח עד ${DAILY_LIMIT} דוחות ביממה. אפשר לנסות שוב מחר.`, 429);
  }

  const kindergartenName = oneLine(body.get("kindergartenName"));
  const reportDate = oneLine(body.get("reportDate"));
  const sent = await sendReportEmail({
    to: to.trim(),
    senderEmail: user.email,
    kindergartenName,
    reportDate,
    filename: reportFileName({ kindergartenName, reportDate }),
    pdf,
  });
  if (!sent) return refuse("שליחת המייל נכשלה. אפשר לנסות שוב.", 502);
  return NextResponse.json({ ok: true });
}
