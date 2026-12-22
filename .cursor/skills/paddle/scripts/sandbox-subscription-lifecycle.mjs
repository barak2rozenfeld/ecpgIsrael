#!/usr/bin/env node
/**
 * Run one sandbox subscription lifecycle step.
 * Usage:
 *   node sandbox-subscription-lifecycle.mjs upgrade
 *   node sandbox-subscription-lifecycle.mjs schedule-cancel
 *   node sandbox-subscription-lifecycle.mjs cancel-now
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SUBSCRIPTION_ID = "sub_01maftftq6k56pc7qwvqh7f5jw";
const PRO_MONTHLY = "pri_01mafrpg9d30hvh2ptnz87rtzf";
const step = process.argv[2];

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

async function paddle(method, apiPath, body) {
  const response = await fetch(`https://sandbox-api.paddle.com${apiPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await response.json();
  if (!response.ok) {
    process.stderr.write(
      JSON.stringify({
        error: "paddle_failed",
        status: response.status,
        code: json?.error?.code ?? null,
        detail: json?.error?.detail ?? null,
      }) + "\n"
    );
    process.exit(1);
  }
  return json.data;
}

let data;
if (step === "upgrade") {
  data = await paddle("PATCH", `/subscriptions/${SUBSCRIPTION_ID}`, {
    items: [{ price_id: PRO_MONTHLY, quantity: 1 }],
    proration_billing_mode: "do_not_bill",
  });
} else if (step === "schedule-cancel") {
  data = await paddle("POST", `/subscriptions/${SUBSCRIPTION_ID}/cancel`, {
    effective_from: "next_billing_period",
  });
} else if (step === "cancel-now") {
  data = await paddle("POST", `/subscriptions/${SUBSCRIPTION_ID}/cancel`, {
    effective_from: "immediately",
  });
} else {
  process.stderr.write("Usage: sandbox-subscription-lifecycle.mjs upgrade|schedule-cancel|cancel-now\n");
  process.exit(1);
}

process.stdout.write(
  JSON.stringify(
    {
      id: data.id,
      status: data.status,
      price_id: data.items?.[0]?.price?.id ?? null,
      product_id: data.items?.[0]?.price?.product_id ?? null,
      scheduled_change: data.scheduled_change,
    },
    null,
    2
  ) + "\n"
);
