#!/usr/bin/env node
/**
 * Confirm the sandbox API can mint a customer portal session for the
 * mirrored customer. Prints only whether a URL was returned, not the URL.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const retzefRoot = path.resolve(scriptDir, "../../../..");

function parseEnv(text) {
  const values = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

const values = parseEnv(fs.readFileSync(path.join(retzefRoot, ".env.local"), "utf8"));
const customerId = "ctm_01mafsd1vgernpfdg1g63df9kp";
const response = await fetch(
  `https://sandbox-api.paddle.com/customers/${customerId}/portal-sessions`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${values.PADDLE_SANDBOX_API_KEY}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({}),
  }
);
const json = await response.json();
const overview = json?.data?.urls?.general?.overview ?? "";
process.stdout.write(
  JSON.stringify(
    {
      ok: response.ok,
      status: response.status,
      has_overview_url: Boolean(overview),
      overview_https: String(overview).startsWith("https://"),
    },
    null,
    2
  ) + "\n"
);
if (!response.ok) process.exit(1);
