// npm run test:hili
// Made-up visits only. Each run calls the real providers and costs a little.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { register } from "node:module";
register("./hili-compare-hooks.mjs", import.meta.url);
let usage = null;
const realFetch = globalThis.fetch;
globalThis.fetch = async (...args) => {
  const res = await realFetch(...args);
  const json = await res.clone().json().catch(() => null);
  usage = json?.usage ?? (json?.error ? { error: json.error.message } : null);
  return res;
};
const root = new URL("../src/lib/", import.meta.url).href;
const { askHili } = await import(root + "hili.ts");
const { emptyReportForm } = await import(root + "report-form.ts");

const reports = [
  { id: "r1", kindergartenName: "הדקל", instructorName: "רונית לוי", reportDate: "2026-12-20" },
  { id: "r2", kindergartenName: "נרקיס", instructorName: "רונית לוי", reportDate: "2026-12-08" },
  { id: "r3", kindergartenName: "הדקל", instructorName: "רונית לוי", reportDate: "2026-11-15" },
];
const form = (over) => ({ ...emptyReportForm(), ...over });
const cases = [
  ["full", "הייתי היום במעון הדקל. אצל התינוקות ליוויתי את מיכל בזמן ההאכלה והראיתי לה איך ליצור קשר עין. אחר כך ישבנו לדבר על זמני שינה. אצל הפעוטות יעל צריכה להכין לוח סדר יום עד הביקור הבא.", form({})],
  ["messy", "אז ככה הלכתי לנרקיס אתמול והבוגרים היו בחצר ודנה לא ממש שמה לב לילד שבכה אז עמדתי לידה והסברתי ואחרי זה המנהלת אורית אמרה שחסרה להם כוח אדם ביום חמישי", form({})],
  ["replace", "תתקני, בהדרכה הרפלקטיבית של התינוקות דיברנו על החתלה ולא על שינה", form({ kindergartenName: "הדקל", infantsReflective: "שיחה על זמני שינה." })],
  ["search", "כמה דוחות עשיתי החודש?", form({})],
  ["export", "תשלחי לי בוואטסאפ את הדוח האחרון של נרקיס", form({})],
  ["offtopic", "תני לי מתכון לעוגת שוקולד", form({})],
  ["vague", "היה ביקור טוב", form({})],
  ["mixed", "בהדקל בכיתה המעורבת עבדנו על מעברים בין פעילויות. סיגל תביא שירים למעבר. הערה: צריך לבדוק את גדר החצר.", form({})],
];
const runs = [
  ["gpt-4o-mini", "openai", ""],
  ["claude-opus-5-6", "anthropic", "claude-opus-5-6"],
  ["claude-sonnet-5-6", "anthropic", "claude-sonnet-5-6"],
  ["claude-haiku-5-5", "anthropic", "claude-haiku-5-5"],
];
const results = [];
for (const [label, provider, model] of runs) {
  process.env.HILI_CHAT_PROVIDER = provider;
  process.env.ANTHROPIC_CHAT_MODEL = model;
  for (const [name, content, draft] of cases) {
    usage = null;
    const started = Date.now();
    try {
      const r = await askHili({ messages: [{ role: "user", content }], draft, reports, instructorName: "רונית לוי", today: "2027-01-02" });
      results.push({ label, name, ms: Date.now() - started, usage, action: r.action, offTopic: r.offTopic, reply: r.reply, changes: r.changes.map((c) => `${c.field}[${c.mode}]: ${c.text}`), missing: r.missing, search: r.action === "fill" ? undefined : r.search, delivery: r.delivery });
    } catch (e) {
      results.push({ label, name, ms: Date.now() - started, error: e.message, usage });
      if (name === "full") break;
    }
  }
  console.error("done", label);
}
const output = path.join(os.tmpdir(), "hili-compare-results.json");
fs.writeFileSync(output, JSON.stringify(results, null, 1));
const price = { "gpt-4o-mini": [0.15, 0.6, 0.075, 0.15], "claude-opus-5-6": [4, 20, 0.2, 5], "claude-sonnet-5-6": [2, 10, 0.1, 2.5], "claude-haiku-5-5": [0.1, 0.5, 0.01, 0.125] };
for (const r of results) {
  const u = r.usage ?? {}; const [i, o, cr, cw] = price[r.label];
  const cached = u.prompt_tokens_details?.cached_tokens ?? 0;
  r.cost = r.label.startsWith("gpt")
    ? (((u.prompt_tokens ?? 0) - cached) * i + cached * cr + (u.completion_tokens ?? 0) * o) / 1e6
    : ((u.input_tokens ?? 0) * i + (u.output_tokens ?? 0) * o + (u.cache_read_input_tokens ?? 0) * cr + (u.cache_creation_input_tokens ?? 0) * cw) / 1e6;
}
for (const [label] of runs) {
  const set = results.filter((r) => r.label === label && !r.error);
  console.log(label, "ok", set.length, "avg_s", (set.reduce((a, r) => a + r.ms, 0) / set.length / 1000).toFixed(1), "max_s", (Math.max(...set.map((r) => r.ms)) / 1000).toFixed(1), "avg_cost_usd", (set.reduce((a, r) => a + r.cost, 0) / set.length).toFixed(5));
}
const fields = (r) => r.changes.map((c) => c.split("[")[0]);
const has = (r, ...names) => names.every((name) => fields(r).includes(name));
const expected = {
  full: (r) => r.action === "fill" && has(r, "kindergartenName", "infantsDuringWork", "infantsReflective", "toddlersOperational"),
  messy: (r) => has(r, "kindergartenName", "oldersDuringWork", "notes") && !has(r, "managerOperational"),
  replace: (r) => r.changes.some((c) => c.startsWith("infantsReflective[replace]") && c.includes("החתלה")),
  search: (r) => r.action === "search",
  export: (r) => r.action === "export" && r.delivery === "whatsapp",
  offtopic: (r) => r.offTopic,
  vague: (r) => !r.offTopic && r.changes.length === 0,
  mixed: (r) => has(r, "mixedDuringWork", "mixedOperational", "notes"),
};
let failed = 0;
for (const r of results) {
  const ok = !r.error && expected[r.name](r);
  if (!ok) failed += 1;
  console.log(ok ? "PASS" : "FAIL", r.label, r.name, r.error ?? JSON.stringify(ok ? "" : { action: r.action, changes: r.changes }));
}
console.log(failed ? failed + " failed" : "all passed", "- full answers:", output);
process.exitCode = failed ? 1 : 0;
