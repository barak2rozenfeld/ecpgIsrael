#!/usr/bin/env node
/**
 * List sandbox notification destinations without printing signing secrets.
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

const envFile = path.join(retzefRoot, ".env.local");
const values = parseEnv(fs.readFileSync(envFile, "utf8"));
const apiKey = values.PADDLE_SANDBOX_API_KEY;
if (!apiKey) {
  process.stderr.write(JSON.stringify({ error: "missing_sandbox_api_key" }) + "\n");
  process.exit(2);
}

const response = await fetch("https://sandbox-api.paddle.com/notification-settings", {
  headers: {
    Authorization: `Bearer ${apiKey}`,
    Accept: "application/json",
  },
});
const json = await response.json();
if (!response.ok) {
  process.stderr.write(
    JSON.stringify({ error: "list_failed", status: response.status, code: json?.error?.code }) + "\n"
  );
  process.exit(1);
}

const destinations = (json.data ?? []).map((item) => ({
  id: item.id,
  description: item.description,
  type: item.type,
  destination: item.destination,
  active: item.active,
  traffic_source: item.traffic_source,
  subscribed_events: (item.subscribed_events ?? []).map((event) => event.name ?? event),
  has_secret: Boolean(item.endpoint_secret_key),
}));

process.stdout.write(JSON.stringify({ count: destinations.length, destinations }, null, 2) + "\n");
