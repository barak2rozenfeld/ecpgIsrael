#!/usr/bin/env node
/**
 * Local webhook verification. Signs payloads with the sandbox destination
 * secret and never prints secrets.
 */
import crypto from "node:crypto";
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

function sign(rawBody, secret) {
  const ts = Math.floor(Date.now() / 1000);
  const h1 = crypto.createHmac("sha256", secret).update(`${ts}:${rawBody}`).digest("hex");
  return `ts=${ts};h1=${h1}`;
}

async function post(rawBody, signature) {
  const headers = { "Content-Type": "application/json" };
  if (signature) headers["Paddle-Signature"] = signature;
  const response = await fetch("http://localhost:3000/api/webhook", {
    method: "POST",
    headers,
    body: rawBody,
  });
  const text = await response.text();
  return { status: response.status, body: text.slice(0, 200) };
}

const values = parseEnv(fs.readFileSync(path.join(retzefRoot, ".env.local"), "utf8"));
const secret = values.PADDLE_SANDBOX_WEBHOOK_SECRET;
if (!secret) {
  process.stderr.write(JSON.stringify({ error: "missing_sandbox_webhook_secret" }) + "\n");
  process.exit(2);
}

const missing = await post("{}", null);
const invalid = await post("{}", "ts=1;h1=deadbeef");

// Replay a signed customer.updated for the existing sandbox customer.
const customerResponse = await fetch(
  "https://sandbox-api.paddle.com/customers/ctm_01mafsd1vgernpfdg1g63df9kp",
  {
    headers: {
      Authorization: `Bearer ${values.PADDLE_SANDBOX_API_KEY}`,
      Accept: "application/json",
    },
  }
);
const customerJson = await customerResponse.json();
const customer = customerJson.data;
const realPayload = JSON.stringify({
  event_id: "evt_local_verify_customer_updated",
  event_type: "customer.updated",
  occurred_at: new Date().toISOString(),
  notification_id: "ntf_local_verify",
  data: {
    id: customer.id,
    name: customer.name,
    email: customer.email,
    marketing_consent: customer.marketing_consent,
    status: customer.status,
    custom_data: customer.custom_data,
    locale: customer.locale,
    created_at: customer.created_at,
    updated_at: customer.updated_at,
    import_meta: customer.import_meta,
  },
});

const valid = await post(realPayload, sign(realPayload, secret));
const ignored = JSON.stringify({
  event_id: "evt_local_verify_ignored",
  event_type: "product.updated",
  occurred_at: new Date().toISOString(),
  notification_id: "ntf_local_verify_ignored",
  data: { id: "pro_ignored" },
});
const ignoredResult = await post(ignored, sign(ignored, secret));

process.stdout.write(
  JSON.stringify(
    {
      missing_signature: missing,
      invalid_signature: invalid,
      valid_customer_updated: valid,
      ignored_product_updated: ignoredResult,
    },
    null,
    2
  ) + "\n"
);
