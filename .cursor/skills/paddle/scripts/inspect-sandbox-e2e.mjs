#!/usr/bin/env node
/**
 * Inspect sandbox checkout results and webhook deliveries.
 * Never prints secrets or customer emails.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const retzefRoot = path.resolve(scriptDir, "../../../..");
const DESTINATION_ID = "ntfset_01mafst8fndt7te8q6gjx7aa3a";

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

async function paddle(apiKey, apiPath) {
  const response = await fetch(`https://sandbox-api.paddle.com${apiPath}`, {
    headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
  });
  const json = await response.json();
  if (!response.ok) {
    throw new Error(`paddle_${response.status}_${apiPath}`);
  }
  return json;
}

const values = parseEnv(fs.readFileSync(path.join(retzefRoot, ".env.local"), "utf8"));
const apiKey = values.PADDLE_SANDBOX_API_KEY;

const customers = await paddle(apiKey, "/customers?per_page=50&order_by=id[DESC]");
const subscriptions = await paddle(apiKey, "/subscriptions?per_page=50&order_by=id[DESC]");
const transactions = await paddle(apiKey, "/transactions?per_page=50&order_by=id[DESC]");
const notifications = await paddle(
  apiKey,
  `/notifications?notification_setting_id=${DESTINATION_ID}&per_page=50&order_by=id[DESC]`
);

const notificationSummaries = [];
for (const item of notifications.data ?? []) {
  const logs = await paddle(apiKey, `/notifications/${item.id}/logs?per_page=10`);
  notificationSummaries.push({
    id: item.id,
    type: item.type,
    status: item.status,
    occurred_at: item.occurred_at,
    times_attempted: item.times_attempted,
    logs: (logs.data ?? []).map((log) => ({
      response_code: log.response_code,
      attempted_at: log.attempted_at,
      response_body: String(log.response_body ?? "").slice(0, 180),
    })),
  });
}

process.stdout.write(
  JSON.stringify(
    {
      customers: (customers.data ?? []).map((row) => ({
        id: row.id,
        status: row.status,
        created_at: row.created_at,
      })),
      subscriptions: (subscriptions.data ?? []).map((row) => ({
        id: row.id,
        customer_id: row.customer_id,
        status: row.status,
        price_id: row.items?.[0]?.price?.id ?? null,
        product_id: row.items?.[0]?.price?.product_id ?? null,
        scheduled_change: row.scheduled_change,
        created_at: row.created_at,
      })),
      transactions: (transactions.data ?? []).map((row) => ({
        id: row.id,
        status: row.status,
        customer_id: row.customer_id,
        subscription_id: row.subscription_id,
        origin: row.origin,
        created_at: row.created_at,
      })),
      notifications: notificationSummaries,
    },
    null,
    2
  ) + "\n"
);
