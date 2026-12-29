import { NextResponse } from "next/server";
import {
  assertHiliReady,
  claimHili,
  hiliLimitResponse,
  hiliReportKey,
  requireHiliUser,
} from "@/lib/hili-access";
import {
  applyChanges,
  hasGuidanceContent,
  isBlankReport,
  wantsCorrection,
  type HiliChange,
} from "@/lib/hili-changes";
import {
  asksForNewReport,
  findOwnedReport,
  inferReportAction,
  latestKindergartenReport,
  listOwnHiliReports,
  loadOwnHiliReport,
  looksLikeVisitDescription,
  matchKindergartenByName,
  mentionedKindergarten,
  searchOwnHiliReports,
  wantsLatestReport,
  wantsRecentReportList,
  type HiliReportAction,
  type HiliReportCard,
} from "@/lib/hili-reports";
import {
  emptyReportForm,
  reportToForm,
  sameKindergarten,
  type ReportForm,
} from "@/lib/report-form";
import {
  HILI_MAX_CONTEXT_CHARS,
  HILI_MAX_CONTEXT_MESSAGES,
  HILI_MAX_MESSAGE_CHARS,
  HILI_OFF_TOPIC_REPLY,
  countHiliReport,
  getAccountHiliUsage,
  isProviderOutage,
  markHiliProviderUnavailable,
  sanitizeDraft,
  updateHiliRequest,
  type HiliMessage,
} from "@/lib/hili";
import { askHiliInParts } from "@/lib/hili-long";
import { israelToday } from "@/lib/report-dates";
import { getProfile } from "@/lib/supabase/user";

export const maxDuration = 60;

/**
 * The latest message is always kept whole. Older messages are left out when the
 * conversation is long, because the form itself already holds what was filled.
 */
function readMessages(input: unknown): HiliMessage[] | null {
  if (!Array.isArray(input) || input.length === 0) return null;
  const messages: HiliMessage[] = [];
  let chars = 0;
  for (const item of input.slice(-HILI_MAX_CONTEXT_MESSAGES).reverse()) {
    if (!item || typeof item !== "object") return null;
    const { role, content } = item as { role?: unknown; content?: unknown };
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") {
      return null;
    }
    const trimmed = content.trim();
    if (messages.length === 0 && (role !== "user" || !trimmed)) return null;
    if (messages.length > 0 && chars + trimmed.length > HILI_MAX_CONTEXT_CHARS) break;
    if (!trimmed) continue;
    chars += trimmed.length;
    messages.unshift({ role, content: trimmed });
  }
  return messages;
}

function lastUserMessage(messages: HiliMessage[]) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index]?.role === "user") return messages[index].content;
  }
  return "";
}

function resolveAction(
  modelAction: HiliReportAction,
  userMessage: string
): HiliReportAction {
  const inferred = inferReportAction(userMessage);
  if (inferred === "new" && asksForNewReport(userMessage)) return "new";
  if (inferred && !looksLikeVisitDescription(userMessage)) return inferred;
  return modelAction;
}

function pickReportId(
  cards: HiliReportCard[],
  reportId: string,
  query: string
) {
  const owned = findOwnedReport(cards, reportId);
  if (owned) return owned;
  if (!query.trim()) return null;
  const matches = searchOwnHiliReports(cards, query);
  return matches.length === 1 ? matches[0] : null;
}

const STABLE_KINDERGARTEN_FIELDS = [
  "kindergartenName",
  "kindergartenAddress",
  "kindergartenSymbol",
  "authority",
  "managerStaff",
  "infantsStaff",
  "toddlersStaff",
  "oldersStaff",
  "mixedStaff",
] as const;

/** Details to add around what Hili understood. They only fill empty fields. */
async function kindergartenDefaults(options: {
  userId: string;
  draft: ReportForm;
  reports: HiliReportCard[];
  userMessage: string;
}) {
  const changes: HiliChange[] = [];
  let name = options.draft.kindergartenName.trim();
  if (!name) {
    name = mentionedKindergarten(options.reports, options.userMessage)?.kindergartenName ?? "";
    if (name) changes.push({ field: "kindergartenName", mode: "fill", text: name });
  }
  const matched = matchKindergartenByName(options.reports, name);
  if (matched.status === "existing") {
    const previous = await loadOwnHiliReport(options.userId, matched.cards[0].id);
    const form = previous ? reportToForm(previous) : null;
    for (const field of STABLE_KINDERGARTEN_FIELDS) {
      const text = form?.[field]?.trim();
      if (text && !options.draft[field]?.trim() && field !== "kindergartenName") {
        changes.push({ field, mode: "fill", text });
      }
    }
  }
  return { changes, name, matched };
}

function withKindergartenReply(
  reply: string,
  name: string,
  matched: ReturnType<typeof matchKindergartenByName>
) {
  if (matched.status === "none" || !name) return reply;
  const label = `מעון ${name.replace(/^מעון\s+/, "")}`;
  if (matched.status === "existing" && !/קיים/.test(reply)) {
    return `${reply} ${label} כבר קיים בחשבון.`.trim();
  }
  if (matched.status === "new" && !/חדש/.test(reply)) {
    return `${reply} ${label} עדיין לא מופיע בדוחות השמורים, ולכן הוא מעון חדש.`.trim();
  }
  if (matched.status === "similar") {
    const names = matched.cards.slice(0, 4).map((card) => card.kindergartenName).join(", ");
    return `${reply} ${label} נרשם כמעון חדש. בחשבון יש מעון בשם דומה: ${names}. אם זה אותו מעון, אפשר לכתוב את השם המדויק.`.trim();
  }
  return reply;
}

/** The message describes a visit to another kindergarten, not a corrected name. */
function isOtherKindergarten(
  draft: ReportForm,
  changes: HiliChange[],
  userMessage: string
) {
  const name = changes.find((change) => change.field === "kindergartenName")?.text;
  return Boolean(
    name &&
      draft.kindergartenName.trim() &&
      !sameKindergarten(name, draft.kindergartenName) &&
      !wantsCorrection(userMessage)
  );
}

export async function POST(request: Request) {
  // The answer has to be sent before the server stops the request.
  const deadline = Date.now() + 52_000;
  const auth = await requireHiliUser();
  if (auth.error) return auth.error;

  const blocked = await assertHiliReady(auth.user.id);
  if (blocked) return blocked;

  const body = (await request.json().catch(() => null)) as {
    sessionId?: string;
    /** The report the message is about, and the id of a new one if it starts. */
    docId?: unknown;
    nextDocId?: unknown;
    messages?: unknown;
    draft?: unknown;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "ההודעה אינה תקינה" }, { status: 400 });
  }

  const sessionId = String(body.sessionId ?? "").trim().slice(0, 80);
  if (!sessionId) {
    return NextResponse.json({ error: "חסר מזהה שיחה" }, { status: 400 });
  }

  const messages = readMessages(body.messages);
  if (!messages) {
    return NextResponse.json({ error: "ההודעה אינה תקינה" }, { status: 400 });
  }
  if (lastUserMessage(messages).length > HILI_MAX_MESSAGE_CHARS) {
    return NextResponse.json(
      { error: "ההודעה ארוכה מדי. אפשר לחלק אותה לשתי הודעות, למשל לפי כיתות." },
      { status: 400 }
    );
  }

  const reportKey = hiliReportKey(body.docId, sessionId);
  let currentDraft = sanitizeDraft(body.draft);
  const reports = auth.features.canAccessHistory
    ? await listOwnHiliReports(auth.user.id)
    : [];
  const profile = await getProfile();
  const instructorName = profile?.full_name?.trim() || "";
  const today = israelToday();
  const userMessage = lastUserMessage(messages);

  // A request for a new report is checked and counted on the new report.
  const claimKey = asksForNewReport(userMessage)
    ? hiliReportKey(body.nextDocId, sessionId)
    : reportKey;
  const claim = await claimHili({
    userId: auth.user.id,
    kind: "chat",
    reportKey: claimKey,
    costAgorot: 8,
  });
  if (claim instanceof NextResponse) return claim;

  /** A new report starts from an empty form and from this message only. */
  const askAboutNewReport = () => {
    currentDraft = emptyReportForm();
    return askHiliInParts({
      messages: messages.slice(-1),
      draft: currentDraft,
      reports,
      instructorName,
      today,
      timeoutMs: Math.max(5_000, deadline - Date.now()),
    });
  };

  try {
    let startNew = asksForNewReport(userMessage);
    let result = startNew
      ? await askAboutNewReport()
      : await askHiliInParts({
          messages,
          draft: currentDraft,
          reports,
          instructorName,
          today,
          timeoutMs: Math.max(5_000, deadline - Date.now()),
        });
    if (
      !startNew &&
      !result.offTopic &&
      !isBlankReport(currentDraft) &&
      (resolveAction(result.action, userMessage) === "new" ||
        isOtherKindergarten(currentDraft, result.changes, userMessage))
    ) {
      startNew = true;
      result = await askAboutNewReport();
    }
    let action = result.offTopic
      ? "fill"
      : startNew
        ? "new"
        : resolveAction(result.action, userMessage);
    if (action === "new") startNew = true;
    const searchQuery = result.searchQuery || userMessage;
    let matches: HiliReportCard[] = [];
    let openedReport = null as Awaited<ReturnType<typeof loadOwnHiliReport>>;
    let asCopy = action === "continue" || result.asCopy;
    let reply = result.offTopic ? HILI_OFF_TOPIC_REPLY : result.reply;

    if (!result.offTopic && wantsLatestReport(userMessage)) {
      const namedMatches = searchOwnHiliReports(reports, userMessage);
      // גיבוי: אם החיפוש לא מצא לפי שם, נחזיר את הדוח האחרון ברשימה (ממוינת מהחדש לישן)
      const latest = namedMatches[0] ?? (reports.length ? reports[0] : undefined);
      if (latest) {
        openedReport = await loadOwnHiliReport(auth.user.id, latest.id);
        action = "open";
        asCopy = false;
        if (openedReport) {
          reply = latest.kindergartenName
            ? `נפתח הדוח האחרון שנשמר בחשבון, של ${latest.kindergartenName}. אפשר לבדוק ולערוך בטופס.`
            : "נפתח הדוח האחרון שנשמר בחשבון. אפשר לבדוק ולערוך בטופס.";
        } else {
          matches = [latest];
          reply = "נמצא הדוח האחרון שנשמר בחשבון. אפשר לפתוח אותו מהרשימה.";
        }
      } else {
        reply = reports.length
          ? "לא נמצא דוח שמור שמתאים לחיפוש. אפשר לנסות שם מעון, תאריך, או שם ממלא הדוח."
          : "עדיין אין דוחות שמורים בחשבון. אפשר להתחיל דוח חדש.";
      }
    } else if (!result.offTopic && action === "search") {
      const listRecent = wantsRecentReportList(userMessage);
      matches = listRecent
        ? reports.slice(0, 8)
        : searchOwnHiliReports(reports, searchQuery);
      if (!matches.length) {
        reply = reports.length
          ? "לא נמצא דוח שמור שמתאים לחיפוש. אפשר לנסות שם מעון, תאריך, או שם ממלא הדוח."
          : "עדיין אין דוחות שמורים בחשבון. אפשר להתחיל דוח חדש.";
      } else if (listRecent) {
        reply = "אלה הדוחות האחרונים שנשמרו בחשבון. אפשר לבחור דוח לפתיחה.";
      } else if (!reply) {
        reply = "נמצאו דוחות שמורים בחשבון. אפשר לבחור דוח לפתיחה.";
      }
    }

    if (
      !result.offTopic &&
      !wantsLatestReport(userMessage) &&
      (action === "open" || action === "continue")
    ) {
      // Continuing copies a previous visit, so it needs the exact kindergarten.
      const continued =
        mentionedKindergarten(reports, userMessage)?.kindergartenName ||
        currentDraft.kindergartenName;
      const chosen =
        action === "continue"
          ? latestKindergartenReport(reports, continued)
          : pickReportId(reports, result.reportId, searchQuery);
      if (chosen) {
        openedReport = await loadOwnHiliReport(auth.user.id, chosen.id);
        asCopy = action === "continue" || result.asCopy;
        if (openedReport) {
          reply =
            action === "continue"
              ? `נפתח המשך מהביקור האחרון במעון ${chosen.kindergartenName || "השמור"}. אפשר לבדוק ולערוך בטופס.`
              : `נפתח הדוח השמור של ${chosen.kindergartenName || "המעון"}. אפשר לבדוק ולערוך בטופס.`;
        }
      } else {
        matches = searchOwnHiliReports(reports, searchQuery);
        reply = matches.length
          ? action === "continue"
            ? "לא ברור מאיזה מעון להמשיך. אפשר לבחור ביקור מהרשימה, והוא ייפתח כדוח חדש."
            : "נמצאו כמה דוחות. אפשר לבחור איזה דוח לפתוח."
          : "לא נמצא דוח שמור לפתיחה. אפשר לחפש שוב, או להתחיל דוח חדש.";
      }
    }

    let changes: HiliChange[] = [];
    let kindergartenStatus: "existing" | "new" | "similar" | null = null;
    if (!result.offTopic && (action === "fill" || action === "new")) {
      changes = result.changes;
      const dateChange = changes.find((change) => change.field === "reportDate");
      if (
        dateChange &&
        currentDraft.reportDate.trim() &&
        dateChange.text !== currentDraft.reportDate.trim() &&
        hasGuidanceContent(currentDraft) &&
        !wantsCorrection(userMessage)
      ) {
        // The form already describes a visit on another date.
        changes = changes.filter((change) => change !== dateChange);
        reply = `${reply} בטופס כבר רשום התאריך ${currentDraft.reportDate.trim()}, והוא לא השתנה. אם זה ביקור אחר, אפשר לבקש דוח חדש. אם צריך לתקן את התאריך, אפשר לכתוב זאת.`.trim();
      }

      const defaults = await kindergartenDefaults({
        userId: auth.user.id,
        draft: applyChanges(currentDraft, changes),
        reports,
        userMessage,
      });
      const nameChanged = changes.some((change) => change.field === "kindergartenName");
      changes = [...changes, ...defaults.changes];
      kindergartenStatus =
        defaults.matched.status === "none" ? null : defaults.matched.status;
      if (nameChanged || defaults.changes.some((change) => change.field === "kindergartenName")) {
        reply = withKindergartenReply(reply, defaults.name, defaults.matched);
      }

      const described = applyChanges(currentDraft, changes);
      if (changes.length && instructorName && !described.instructorName.trim()) {
        changes.push({ field: "instructorName", mode: "fill", text: instructorName });
      }
      if (
        changes.length &&
        !described.reportDate.trim() &&
        (looksLikeVisitDescription(userMessage) || hasGuidanceContent(described))
      ) {
        changes.push({ field: "reportDate", mode: "fill", text: today });
      }
    }
    if (action === "new") {
      // כשנפתח דוח חדש, ה-reply חייב לשקף זאת – לא להשאיר תשובה מבלבלת מה-LLM
      const kgName = applyChanges(currentDraft, changes).kindergartenName.trim();
      if (!reply || /לא נמצא|אין דוח|לא מצאתי|אין מידע/.test(reply)) {
        reply = kgName
          ? `נפתח דוח חדש עבור מעון ${kgName}. אפשר לתאר את הביקור ולאשר בטופס.`
          : "נפתח דוח חדש וריק. אפשר לתאר את הביקור, ואני אשייך כל חלק לשדה המתאים.";
      }
    }

    const readyForForm =
      changes.length > 0 &&
      Boolean(applyChanges(currentDraft, changes).kindergartenName.trim());

    // A message that opened another report is counted on that report.
    const billedKey = startNew ? hiliReportKey(body.nextDocId, sessionId) : reportKey;
    if (billedKey !== claimKey) {
      await updateHiliRequest(claim, { reportKey: billedKey });
    }
    if (changes.length) {
      const limit = await countHiliReport(auth.user.id, billedKey);
      if (limit) return hiliLimitResponse(auth.user.id, limit);
    }

    return NextResponse.json({
      reply,
      offTopic: result.offTopic,
      changes,
      missing: result.missing,
      readyForForm,
      action,
      matches,
      openedReport,
      asCopy,
      startNew,
      // The user asked for a new report, so it opens without another click.
      openNow: startNew && asksForNewReport(userMessage),
      kindergartenStatus,
      usage: await getAccountHiliUsage(auth.user.id).catch(() => null),
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "provider_error";
    if (isProviderOutage(error)) {
      markHiliProviderUnavailable(code);
    }
    // A message that was not answered does not use up the allowance.
    await updateHiliRequest(claim, { errorCode: code, costAgorot: 0 });
    return NextResponse.json(
      {
        error:
          code === "provider_quota"
            ? "הילי לא זמינה כרגע בגלל מכסת הספק. אפשר למלא את הדוח בטופס הידני."
            : code === "reply_too_long"
              ? "התיאור ארוך מדי לתשובה אחת. אפשר לחלק אותו לשתי הודעות, למשל לפי כיתות. הטקסט נשאר בתיבת הכתיבה."
              : code === "reply_timeout"
                ? "התשובה התעכבה יותר מדי. הטקסט נשאר בתיבת הכתיבה, ואפשר לשלוח שוב. אם התיאור ארוך, כדאי לחלק אותו לשתי הודעות."
            : "הילי לא הצליחה לענות כרגע. אפשר לנסות שוב, או למלא בטופס הידני.",
      },
      { status: 502 }
    );
  }
}
