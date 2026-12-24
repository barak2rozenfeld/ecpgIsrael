#!/usr/bin/env node
/**
 * Update the existing sandbox notification destination URL.
 * Never prints signing secrets.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DESTINATION_ID = "ntfset_01mafst8fndt7te8q6gjx7aa3a";
const nextUrl = process.argv[2];
if (!nextUrl || !nextUrl.startsWith("https://")) {
  process.stderr.write("Usage: update-sandbox-destination-url.mjs https://host/api/webhook\n");
  process.exit(1);
}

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
const apiKey = values.PADDLE_SANDBOX_API_KEY;
if (!apiKey) {
  process.stderr.write(JSON.stringify({ error: "missing_sandbox_api_key" }) + "\n");
  process.exit(2);
}

const response = await fetch(
  `https://sandbox-api.paddle.com/notification-settings/${DESTINATION_ID}`,
  {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ destination: nextUrl }),
  }
);
const json = await response.json();
if (!response.ok) {
  process.stderr.write(
    JSON.stringify({
      error: "update_failed",
      status: response.status,
      code: json?.error?.code ?? null,
    }) + "\n"
  );
  process.exit(1);
}

process.stdout.write(
  JSON.stringify(
    {
      id: json.data.id,
      destination: json.data.destination,
      active: json.data.active,
      traffic_source: json.data.traffic_source,
    },
    null,
    2
  ) + "\n"
);
