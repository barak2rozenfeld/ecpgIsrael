#!/usr/bin/env node
/**
 * Create or reuse the sandbox webhook destination and store the signing
 * secret in .env.local. Never prints secret values.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DESTINATION_URL = "https://ecpgisrael.space/api/webhook";
const DESCRIPTION = "doch-hadrakha-sandbox-fulfillment";
const EVENTS = [
  "subscription.created",
  "subscription.updated",
  "subscription.canceled",
  "customer.created",
  "customer.updated",
  "transaction.completed",
  "adjustment.created",
  "adjustment.updated",
];

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const retzefRoot = path.resolve(scriptDir, "../../../..");
const envFile = path.join(retzefRoot, ".env.local");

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

function upsertEnvValue(text, key, value) {
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, "m");
  if (pattern.test(text)) return text.replace(pattern, line);
  const suffix = text.endsWith("\n") || text.length === 0 ? "" : "\n";
  return `${text}${suffix}${line}\n`;
}

async function paddle(apiKey, method, apiPath, body) {
  const response = await fetch(`https://sandbox-api.paddle.com${apiPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, json };
}

function publicView(item) {
  return {
    id: item.id,
    description: item.description,
    destination: item.destination,
    active: item.active,
    traffic_source: item.traffic_source,
    subscribed_events: (item.subscribed_events ?? []).map((event) => event.name ?? event),
    has_secret: Boolean(item.endpoint_secret_key),
  };
}

const envText = fs.readFileSync(envFile, "utf8");
const values = parseEnv(envText);
const apiKey = values.PADDLE_SANDBOX_API_KEY;
if (!apiKey) {
  process.stderr.write(JSON.stringify({ error: "missing_sandbox_api_key" }) + "\n");
  process.exit(2);
}

const listed = await paddle(apiKey, "GET", "/notification-settings");
if (!listed.ok) {
  process.stderr.write(
    JSON.stringify({
      error: "list_failed",
      status: listed.status,
      code: listed.json?.error?.code ?? null,
    }) + "\n"
  );
  process.exit(1);
}

const existing = (listed.json.data ?? []).find(
  (item) =>
    item.destination === DESTINATION_URL || item.description === DESCRIPTION
);

let setting = existing ?? null;
let created = false;

if (!setting) {
  const createdResponse = await paddle(apiKey, "POST", "/notification-settings", {
    description: DESCRIPTION,
    type: "url",
    destination: DESTINATION_URL,
    subscribed_events: EVENTS,
    traffic_source: "all",
  });
  if (!createdResponse.ok) {
    process.stderr.write(
      JSON.stringify({
        error: "create_failed",
        status: createdResponse.status,
        code: createdResponse.json?.error?.code ?? null,
      }) + "\n"
    );
    process.exit(1);
  }
  setting = createdResponse.json.data;
  created = true;
}

const detail = await paddle(apiKey, "GET", `/notification-settings/${setting.id}`);
if (!detail.ok || !detail.json?.data?.endpoint_secret_key) {
  process.stderr.write(
    JSON.stringify({
      error: "secret_read_failed",
      status: detail.status,
      id: setting.id,
    }) + "\n"
  );
  process.exit(1);
}

const secret = detail.json.data.endpoint_secret_key;
const nextEnv = upsertEnvValue(envText, "PADDLE_SANDBOX_WEBHOOK_SECRET", secret);
fs.writeFileSync(envFile, nextEnv);

process.stdout.write(
  JSON.stringify(
    {
      created,
      reused: !created,
      destination: publicView(detail.json.data),
      secret_stored: true,
      secret_prefix: String(secret).startsWith("pdl_ntfset_") ? "pdl_ntfset_" : "unexpected",
    },
    null,
    2
  ) + "\n"
);
