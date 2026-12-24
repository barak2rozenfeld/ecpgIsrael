import { NextResponse } from "next/server";
import { assertAccountQuota, assertHiliReady, requireHiliUser } from "@/lib/hili-access";
import {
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
import { reportToForm, type ReportForm } from "@/lib/report-form";
import {
  HILI_MAX_MESSAGE_CHARS,
  HILI_MAX_MESSAGES,
  HILI_OFF_TOPIC_REPLY,
  applyHiliDraftDefaults,
  askHili,
  draftHasVisitContent,
  getAccountHiliUsage,
  israelToday,
  mergeDraft,
  markHiliProviderUnavailable,
  recordHiliUsage,
  sanitizeDraft,
  type HiliMessage,
} from "@/lib/hili";
import { getProfile } from "@/lib/supabase/user";

export const maxDuration = 60;

function readMessages(input: unknown): HiliMessage[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > HILI_MAX_MESSAGES) {
    return null;
  }
  const messages: HiliMessage[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") return null;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") {
      return null;
    }
    const trimmed = content.trim();
    if (!trimmed || trimmed.length > HILI_MAX_MESSAGE_CHARS) return null;
    messages.push({ role, content: trimmed });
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
  "kindergartenSymbol",
  "authority",
  "infantsStaff",
  "toddlersStaff",
  "oldersStaff",
  "mixedStaff",
] as const;

function fillEmptyStableFields(draft: ReportForm, previous: ReportForm) {
  const next = { ...draft };
  for (const key of STABLE_KINDERGARTEN_FIELDS) {
    if (!next[key]?.trim() && previous[key]?.trim()) {
      next[key] = previous[key].trim();
    }
  }
  return next;
}

async function enrichKindergartenDraft(options: {
  userId: string;
  draft: ReportForm;
  reports: HiliReportCard[];
  userMessage: string;
}) {
  let draft = { ...options.draft };
  if (!draft.kindergartenName.trim()) {
    const mentioned = mentionedKindergarten(options.reports, options.userMessage);
    if (mentioned?.kindergartenName) {
      draft.kindergartenName = mentioned.kindergartenName;
    }
  }
  const name = draft.kindergartenName.trim();
  if (!name) {
    return {
      draft,
      kindergartenStatus: null as "existing" | "new" | "ambiguous" | null,
      kindergartenMatches: [] as HiliReportCard[],
    };
  }
  const matched = matchKindergartenByName(options.reports, name);
  if (matched.status === "existing" && matched.cards[0]) {
    const previous = await loadOwnHiliReport(options.userId, matched.cards[0].id);
    if (previous) {
      draft = fillEmptyStableFields(draft, reportToForm(previous));
      draft.kindergartenName = previous.kindergarten_name.trim() || draft.kindergartenName;
    }
    return {
      draft,
      kindergartenStatus: "existing" as const,
      kindergartenMatches: matched.cards.slice(0, 8),
    };
  }
  if (matched.status === "ambiguous") {
    return {
      draft,
      kindergartenStatus: "ambiguous" as const,
      kindergartenMatches: matched.cards.slice(0, 8),
    };
  }
  return {
    draft,
    kindergartenStatus: matched.status === "new" ? ("new" as const) : null,
    kindergartenMatches: [] as HiliReportCard[],
  };
}

function withKindergartenReply(
  reply: string,
  status: "existing" | "new" | "ambiguous" | null,
  name: string
) {
  if (!status || !name.trim()) return reply;
  if (status === "existing" && !/קיים/.test(reply)) {
    return `${reply} המעון ${name} כבר קיים בחשבון.`.trim();
  }
  if (status === "new" && !/חדש/.test(reply)) {
    return `${reply} המעון ${name} עדיין לא מופיע בדוחות השמורים, ולכן הוא מעון חדש.`.trim();
  }
  if (status === "ambiguous" && !/כמה מעונות|איזה מעון/.test(reply)) {
    return `${reply} נמצאו כמה מעונות דומים. אפשר לכתוב את שם המעון המדויק.`.trim();
  }
  return reply;
}

export async function POST(request: Request) {
  const auth = await requireHiliUser();
  if (auth.error) return auth.error;

  const blocked = await assertHiliReady(auth.user.id);
  if (blocked) return blocked;

  const body = (await request.json().catch(() => null)) as {
    sessionId?: string;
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

  const quota = await assertAccountQuota(auth.user.id, sessionId);
  if (quota instanceof NextResponse) return quota;

  const currentDraft = sanitizeDraft(body.draft);
  const reports = auth.features.canAccessHistory
    ? await listOwnHiliReports(auth.user.id)
    : [];
  const profile = await getProfile();
  const instructorName = profile?.full_name?.trim() || "";
  const today = israelToday();

  try {
    const result = await askHili({
      messages,
      draft: currentDraft,
      reports,
      instructorName,
      today,
    });
    const userMessage = lastUserMessage(messages);
    let action = result.offTopic
      ? "fill"
      : resolveAction(result.action, userMessage);
    const searchQuery = result.searchQuery || userMessage;
    let matches: HiliReportCard[] = [];
    let openedReport = null as Awaited<ReturnType<typeof loadOwnHiliReport>>;
    let asCopy = action === "continue" || result.asCopy;
    let startNew = false;
    let reply = result.offTopic ? HILI_OFF_TOPIC_REPLY : result.reply;

    if (!result.offTopic && wantsLatestReport(userMessage)) {
      const namedMatches = searchOwnHiliReports(reports, userMessage);
      const latest = namedMatches[0];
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
      const chosen =
        pickReportId(reports, result.reportId, searchQuery) ||
        (action === "continue"
          ? latestKindergartenReport(reports, searchQuery)
          : null);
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
          ? "נמצאו כמה דוחות. אפשר לבחור איזה דוח לפתוח."
          : "לא נמצא דוח שמור לפתיחה. אפשר לחפש שוב, או להתחיל דוח חדש.";
      }
    }

    if (!result.offTopic && action === "new") {
      startNew = true;
      if (!reply) reply = "אפשר להתחיל דוח חדש. אחר כך צריך לבדוק ולאשר בטופס.";
    }

    const mergedDraft =
      result.offTopic || action === "open" || action === "continue"
        ? currentDraft
        : mergeDraft(currentDraft, result.draft);
    let draft =
      result.offTopic || action === "open" || action === "continue"
        ? mergedDraft
        : applyHiliDraftDefaults(mergedDraft, {
            instructorName,
            today,
            fillToday:
              action === "fill" &&
              (looksLikeVisitDescription(userMessage) || draftHasVisitContent(mergedDraft)),
          });
    let kindergartenStatus: "existing" | "new" | "ambiguous" | null = null;
    if (!result.offTopic && action === "fill") {
      const enriched = await enrichKindergartenDraft({
        userId: auth.user.id,
        draft,
        reports,
        userMessage,
      });
      draft = enriched.draft;
      kindergartenStatus = enriched.kindergartenStatus;
      if (enriched.kindergartenStatus === "ambiguous" && !matches.length) {
        matches = enriched.kindergartenMatches;
      }
      reply = withKindergartenReply(reply, kindergartenStatus, draft.kindergartenName);
    }
    const readyForForm =
      !result.offTopic &&
      action === "fill" &&
      Boolean(draft.kindergartenName.trim()) &&
      (result.readyForForm ||
        Boolean(draft.instructorName.trim()) ||
        draftHasVisitContent(draft));

    await recordHiliUsage({
      userId: auth.user.id,
      kind: "chat",
      reportSessionId: sessionId,
      estimatedCostAgorot: 8,
    });

    if (readyForForm && !quota.already) {
      await recordHiliUsage({
        userId: auth.user.id,
        kind: "draft",
        reportSessionId: sessionId,
      });
    }

    return NextResponse.json({
      reply,
      offTopic: result.offTopic,
      draft,
      missing: result.missing,
      readyForForm,
      action,
      matches,
      openedReport,
      asCopy,
      startNew,
      kindergartenStatus,
      usage: await getAccountHiliUsage(auth.user.id),
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "provider_error";
    if (code === "provider_quota" || code === "provider_error") {
      markHiliProviderUnavailable(code);
    }
    await recordHiliUsage({
      userId: auth.user.id,
      kind: "chat",
      reportSessionId: sessionId,
      errorCode: code,
    });
    return NextResponse.json(
      {
        error:
          code === "provider_quota"
            ? "הילי לא זמינה כרגע בגלל מכסת הספק. אפשר למלא את הדוח בטופס הידני."
            : "הילי לא הצליחה לענות כרגע. אפשר לנסות שוב, או למלא בטופס הידני.",
      },
      { status: 502 }
    );
  }
}
