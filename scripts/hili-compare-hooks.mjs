// Lets Node load the site's TypeScript for the Hili test.
import fs from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const rootUrl = new URL("../", import.meta.url);
const root = fileURLToPath(rootUrl).replace(/[\\/]$/, "");
const srcUrl = new URL("src/", rootUrl).href;
const ts = createRequire(root + "/package.json")("typescript");
export async function resolve(spec, context, next) {
  let base = null;
  if (spec.startsWith("@/")) base = srcUrl + spec.slice(2);
  else if (spec.startsWith(".") && context.parentURL?.startsWith(srcUrl)) base = new URL(spec, context.parentURL).href;
  if (base) for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
    const file = fileURLToPath(base + ext);
    if (fs.existsSync(file) && fs.statSync(file).isFile()) return { url: base + ext, shortCircuit: true };
  }
  return next(spec, context);
}
export async function load(url, context, next) {
  if (url.startsWith(srcUrl) && /\.tsx?$/.test(url)) {
    const out = ts.transpileModule(fs.readFileSync(fileURLToPath(url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
    return { format: "module", source: out.outputText, shortCircuit: true };
  }
  return next(url, context);
}
