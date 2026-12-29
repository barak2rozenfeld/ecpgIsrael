import { askHili, type HiliDraftResult } from "@/lib/hili";
import type { HiliChange } from "@/lib/hili-changes";

/** A longer message gets a reply that can be cut before every field is in it. */
const SPLIT_ABOVE = 4500;
const PART_CHARS = 4000;
const TAIL_CHARS = 400;

const SINGLE_VALUE = new Set([
  "kindergartenName",
  "kindergartenAddress",
  "kindergartenSymbol",
  "authority",
  "reportDate",
  "instructorName",
]);

/** Cut at the end of a sentence or a line, never in the middle of a word. */
export function splitMessage(text: string, size = PART_CHARS) {
  const parts: string[] = [];
  let rest = text.trim();
  while (rest.length > size) {
    const window = rest.slice(0, size);
    const sentence = Math.max(
      window.lastIndexOf(". "),
      window.lastIndexOf("! "),
      window.lastIndexOf("? "),
      window.lastIndexOf("\n")
    );
    const space = window.lastIndexOf(" ");
    const cut = sentence > size * 0.5 ? sentence + 1 : space > 0 ? space : size;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

function merge(results: HiliDraftResult[]): HiliDraftResult {
  const useful = results.filter((result) => !result.offTopic);
  if (!useful.length) return results[0];
  const changes: HiliChange[] = [];
  const taken = new Set<string>();
  for (const result of useful) {
    for (const change of result.changes) {
      // A name or a date is taken from the first part that mentions it.
      if (SINGLE_VALUE.has(change.field)) {
        if (taken.has(change.field)) continue;
        taken.add(change.field);
      }
      changes.push(change);
    }
  }
  return {
    ...useful[0],
    reply: "התיאור היה ארוך, ולכן קראתי אותו בחלקים. כדאי לבדוק בטופס שכל הפרטים נכנסו.",
    changes,
    missing: [],
    readyForForm: useful.some((result) => result.readyForForm),
  };
}

export async function askHiliInParts(
  options: Parameters<typeof askHili>[0]
): Promise<HiliDraftResult> {
  const last = options.messages[options.messages.length - 1];
  if (!last || last.content.length <= SPLIT_ABOVE) return askHili(options);

  const parts = splitMessage(last.content);
  const earlier = options.messages.slice(0, -1);
  const results = await Promise.all(
    parts.map((part, index) =>
      askHili({
        ...options,
        messages: [...earlier, { role: "user", content: part }],
        context:
          index === 0
            ? undefined
            : parts[index - 1].slice(-TAIL_CHARS),
      })
    )
  );
  return merge(results);
}
