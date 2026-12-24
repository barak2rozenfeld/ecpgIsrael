#!/usr/bin/env node
/**
 * Replay a signed subscription.updated for the existing sandbox subscription.
 * Never prints secrets or customer emails.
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

const values = parseEnv(fs.readFileSync(path.join(retzefRoot, ".env.local"), "utf8"));
const secret = values.PADDLE_SANDBOX_WEBHOOK_SECRET;
const apiKey = values.PADDLE_SANDBOX_API_KEY;
const subscriptionId = "sub_01mafsj0gxmnb68qbcvc9qn2fq";

const response = await fetch(`https://sandbox-api.paddle.com/subscriptions/${subscriptionId}`, {
  headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
});
const json = await response.json();
if (!response.ok) {
  process.stderr.write(JSON.stringify({ error: "subscription_fetch_failed", status: response.status }) + "\n");
  process.exit(1);
}

const sub = json.data;
const payload = JSON.stringify({
  event_id: "evt_local_verify_subscription_updated",
  event_type: "subscription.updated",
  occurred_at: new Date().toISOString(),
  notification_id: "ntf_local_verify_subscription",
  data: sub,
});

const webhook = await fetch("http://localhost:3000/api/webhook", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Paddle-Signature": sign(payload, secret),
  },
  body: payload,
});

process.stdout.write(
  JSON.stringify(
    {
      status: webhook.status,
      subscription_id: sub.id,
      subscription_status: sub.status,
    },
    null,
    2
  ) + "\n"
);
