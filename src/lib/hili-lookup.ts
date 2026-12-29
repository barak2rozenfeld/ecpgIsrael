import { emailInMessage, type HiliDelivery } from "@/lib/hili-bridge";
import { hasGuidanceContent, isBlankReport } from "@/lib/hili-changes";
import {
  commandText,
  completeSearch,
  contentAnswer,
  deliveryInMessage,
  describeSearch,
  hasFilters,
  needsContent,
  runSearch,
  uniqueKindergartenCards,
  type HiliContent,
  type HiliFound,
  type HiliReportAction,
  type HiliReportCard,
  type HiliSearch,
} from "@/lib/hili-search";
import { forKindergarten, sameKindergarten, type ReportForm } from "@/lib/report-form";

export type HiliExportTarget = {
  /** "current" is the report that the conversation is about. */
  target: "current" | "saved";
  report: HiliReportCard | null;
  delivery: HiliDelivery;
  email: string;
};

export type HiliLookup = {
  reply: string;
  matches: HiliFound[];
  /** What choosing a report from the list does. */
  pick: "open" | "copy" | "visit" | "export";
  open: { id: string; how: "open" | "copy" | "visit" } | null;
  delivery: HiliExportTarget | null;
};

const LIST = 8;
const NONE = "עדיין אין דוחות שמורים בחשבון. אפשר להתחיל דוח חדש.";

const DELIVERY_LABEL: Record<HiliDelivery, string> = {
  pdf: "הורדת PDF",
  word: "הורדת Word",
  email: "שליחה במייל",
  whatsapp: "שיתוף בוואטסאפ",
  print: "הדפסה",
  any: "",
};

function label(card: HiliReportCard) {
  const name = card.kindergartenName || "מעון בלי שם";
  return card.reportDate ? `${name}, ${card.reportDate}` : name;
}

function card(found: HiliFound): HiliReportCard {
  const { id, kindergartenName, instructorName, reportDate } = found;
  return { id, kindergartenName, instructorName, reportDate };
}

function answer(reply: string, rest: Partial<HiliLookup> = {}): HiliLookup {
  return { reply, matches: [], pick: "open", open: null, delivery: null, ...rest };
}

const ORDINALS: [RegExp, number][] = [
  [/(?:^|\s)(?:את |על )?הראשון(?: ברשימה)?$/, 0],
  [/(?:^|\s)השני(?:$|\s)/, 1],
  [/(?:^|\s)השלישי(?:$|\s)/, 2],
  [/(?:^|\s)הרביעי(?:$|\s)/, 3],
  [/(?:^|\s)החמישי(?:$|\s)/, 4],
];

/** A report that was chosen from the list of the previous answer. */
function chosenFromShown(shown: HiliReportCard[], reportId: string, text: string) {
  if (!shown.length) return null;
  if (shown.length > 1 && text.split(" ").length <= 10) {
    const ordinal = ORDINALS.find(([pattern]) => pattern.test(text));
    if (ordinal && shown[ordinal[1]]) return shown[ordinal[1]];
  }
  const refers = /(?:^|\s)(?:אותו|אותה|זה|הזה|הזאת|עליו|ממנו|כן|בדיוק|הראשון|השני|השלישי|האחרון ברשימה)(?:$|\s)/.test(text);
  if (!refers) return null;
  return shown.find((item) => item.id === reportId) ?? (shown.length === 1 ? shown[0] : null);
}

export async function lookUpReports(options: {
  action: Exclude<HiliReportAction, "fill" | "new">;
  message: string;
  model: { search: HiliSearch; searchQuery: string; reportId: string; delivery: HiliDelivery };
  cards: HiliReportCard[];
  shown: HiliReportCard[];
  draft: ReportForm;
  today: string;
  instructorName: string;
  loadContent: () => Promise<{ cards: HiliReportCard[]; content: Map<string, HiliContent> }>;
}): Promise<HiliLookup> {
  const { action, message, model, draft } = options;
  let cards = options.cards;
  const text = commandText(message);
  const search = completeSearch({
    model: model.search,
    legacyQuery: model.searchQuery,
    message,
    cards,
    today: options.today,
    action,
    instructorName: options.instructorName,
  });
  const hasDraft = !isBlankReport(draft);

  if (action === "visit") {
    const places = uniqueKindergartenCards(cards);
    if (!places.length) return answer(NONE);
    const exact = places.find((item) => sameKindergarten(item.kindergartenName, search.kindergarten));
    const similar = search.kindergarten
      ? runSearch(places, { ...search, instructor: "", from: "", to: "", keywords: [], section: "", unapproved: false, skip: 0, order: "newest" })
      : [];
    const chosen = exact ?? (similar.length === 1 ? similar[0] : null);
    if (chosen) return visitAnswer(chosen);
    return answer(
      search.kindergarten && !similar.length
        ? `לא מצאתי בחשבון מעון בשם ${search.kindergarten}. אפשר לבחור מעון מהרשימה, או לבקש דוח חדש.`
        : "אפשר לבחור מעון. ייפתח דוח חדש וריק עם פרטי המעון בלבד, והדוחות הקודמים יישארו שמורים.",
      { matches: (similar.length ? similar : places).slice(0, 20), pick: "visit" }
    );
  }

  const said = deliveryInMessage(message);
  const delivery: HiliDelivery = said !== "any" ? said : model.delivery;
  const email = emailInMessage(message);
  const filtered = hasFilters(search);
  const picked =
    (filtered && !search.current) || (hasDraft && /(?:הדוח|הקובץ) (?:הזה|הנוכחי|הפתוח|שפתוח)/.test(text))
      ? null
      : chosenFromShown(options.shown, model.reportId, text);

  if (action === "export") {
    const next = delivery === "any"
      ? "אפשר לבחור איך להוריד או לשלוח."
      : `לחיצה על "${DELIVERY_LABEL[delivery]}" תבצע את זה. אפשר גם לבחור דרך אחרת.`;
    const wantsSaved = search.limit > 0 || search.skip > 0 || search.order === "oldest" || /דוחות/.test(text);
    const sameAsDraft =
      Boolean(search.kindergarten) &&
      sameKindergarten(search.kindergarten, draft.kindergartenName) &&
      !hasFilters({ ...search, kindergarten: "" });
    if (hasDraft && !picked && !wantsSaved && (!filtered || sameAsDraft)) {
      return answer(`הדוח של ${draft.kindergartenName.trim() || "הטופס הפתוח"} כאן. ${next}`, {
        delivery: { target: "current", report: null, delivery, email },
      });
    }
  }

  if (action !== "export" && search.question && hasDraft && hasGuidanceContent(draft) && !filtered && !search.limit && !picked && (search.current || !cards.length)) {
    return answer(`זה מה שכתוב בדוח הפתוח:\n${contentAnswer(draft, search)}`);
  }

  if (!cards.length) return answer(NONE);

  let content = new Map<string, HiliContent>();
  const wide = cards.length >= 80 && (filtered || search.count || search.order === "oldest");
  if (needsContent(search) || search.instructor || wide) {
    const loaded = await options.loadContent();
    cards = loaded.cards;
    content = loaded.content;
  }

  const found = picked ? [picked as HiliFound] : runSearch(cards, search, content);
  const about = picked ? "" : describeSearch(search);
  const pick: HiliLookup["pick"] = action === "export" ? "export" : action === "continue" ? "copy" : "open";
  const pendingDelivery = action === "export" ? { target: "saved" as const, report: null, delivery, email } : null;

  if (!found.length) {
    if (search.count) return answer(`לא נמצאו דוחות שמורים${about ? ` (${about})` : ""}. בסך הכול שמורים בחשבון ${cards.length}.`);
    return answer(
      `לא מצאתי דוח שמור שמתאים${about ? ` (${about})` : ""}. אלה הדוחות האחרונים בחשבון. אפשר לבחור אחד מהם, או לנסח את הבקשה אחרת.`,
      { matches: cards.slice(0, 5), pick, delivery: pendingDelivery }
    );
  }

  const list = found.slice(0, search.limit || LIST);
  const one = found.length === 1 || search.limit === 1 ? found[0] : null;
  const scope = about ? ` (${about})` : "";

  if (action === "export") {
    if (one) {
      const next = delivery === "any"
        ? "אפשר לבחור איך להוריד או לשלוח."
        : `לחיצה על "${DELIVERY_LABEL[delivery]}" תבצע את זה. אפשר גם לבחור דרך אחרת.`;
      return answer(`מצאתי את הדוח של ${label(one)}. ${next}`, {
        delivery: { target: "saved", report: card(one), delivery, email },
      });
    }
    return answer(`נמצאו ${found.length} דוחות${scope}. אפשר לבחור את הדוח שרוצים להוריד או לשלוח.`, {
      matches: list,
      pick,
      delivery: pendingDelivery,
    });
  }

  if (action === "continue") {
    const chosen =
      one ??
      (search.kindergarten ? found[0] : null) ??
      (!filtered && hasDraft
        ? found.find((item) => sameKindergarten(item.kindergartenName, draft.kindergartenName)) ?? null
        : null);
    if (chosen) {
      return answer(`נפתח העתק של הדוח של ${label(chosen)} כדוח חדש. הדוח המקורי נשאר שמור.`, {
        open: { id: chosen.id, how: "copy" },
      });
    }
    return answer("אפשר לבחור איזה דוח להעתיק. ההעתק ייפתח כדוח חדש.", { matches: list, pick });
  }

  if (search.count) {
    const total = found.length === 1 ? "נמצא דוח שמור אחד" : `נמצאו ${found.length} דוחות שמורים`;
    return answer(`${total}${scope}.`, { matches: found.slice(0, LIST) });
  }

  if (search.question) {
    const target = one ?? found[0];
    const form = content.get(target.id)?.form;
    if (form) {
      const intro = one ? `בדוח של ${label(target)}` : `נמצאו ${found.length} דוחות${scope}. בדוח ${search.order === "oldest" ? "הראשון" : "האחרון"} מביניהם, ${label(target)}`;
      return answer(`${intro}:\n${contentAnswer(form, search)}`, { matches: one ? [card(one)] : list });
    }
  }

  if (one && action === "search" && !picked && !search.limit && search.keywords.length) {
    return answer(`נמצא דוח אחד${scope}. אפשר לפתוח אותו.`, { matches: list });
  }
  if (one && (action === "open" || search.limit === 1 || picked || filtered)) {
    const which = search.limit === 1 && !search.skip && !picked
      ? `הדוח ${search.order === "oldest" ? "הראשון" : "האחרון"}${scope}`
      : "הדוח השמור";
    return answer(`נפתח ${which}: ${label(one)}. אפשר לערוך בטופס, או להוריד ולשלוח מכאן.`, {
      open: { id: one.id, how: "open" },
    });
  }

  const intro = about
    ? `נמצאו ${found.length} דוחות${scope}.`
    : search.order === "oldest"
      ? "אלה הדוחות הראשונים שנשמרו בחשבון."
      : "אלה הדוחות האחרונים שנשמרו בחשבון.";
  const more = !search.limit && found.length > list.length ? ` מוצגים ${list.length}, והשאר נמצאים בעמוד הדוחות שלי.` : "";
  return answer(`${intro}${more} אפשר לבחור דוח.`, { matches: list, pick });
}

export function visitAnswer(chosen: HiliReportCard): HiliLookup {
  return answer(
    `נפתח דוח חדש וריק ${forKindergarten(chosen.kindergartenName)}, עם פרטי המעון בלבד. הדוחות הקודמים נשארים שמורים. אפשר לתאר את הביקור.`,
    { open: { id: chosen.id, how: "visit" } }
  );
}
