#!/usr/bin/env node
/**
 * Mirror existing sandbox customers and subscriptions into Supabase.
 * Does not delete any Paddle or database rows. Never prints secrets.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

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

async function paddleList(apiKey, apiPath) {
  const items = [];
  let url = `https://sandbox-api.paddle.com${apiPath}`;
  while (url) {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
    });
    const json = await response.json();
    if (!response.ok) {
      throw new Error(`paddle_list_failed:${response.status}`);
    }
    items.push(...(json.data ?? []));
    url = json.meta?.pagination?.has_more ? json.meta.pagination.next : null;
  }
  return items;
}

const values = parseEnv(fs.readFileSync(path.join(retzefRoot, ".env.local"), "utf8"));
if (!values.PADDLE_SANDBOX_API_KEY) {
  process.stderr.write(JSON.stringify({ error: "missing_sandbox_api_key" }) + "\n");
  process.exit(2);
}
if (!values.NEXT_PUBLIC_SUPABASE_URL || !values.SUPABASE_SERVICE_ROLE_KEY) {
  process.stderr.write(JSON.stringify({ error: "missing_supabase_admin" }) + "\n");
  process.exit(2);
}

const admin = createClient(values.NEXT_PUBLIC_SUPABASE_URL, values.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const customers = await paddleList(values.PADDLE_SANDBOX_API_KEY, "/customers?per_page=50");
const subscriptions = await paddleList(
  values.PADDLE_SANDBOX_API_KEY,
  "/subscriptions?per_page=50"
);

for (const customer of customers) {
  const { error } = await admin.rpc("upsert_paddle_customer", {
    p_customer_id: customer.id,
    p_email: customer.email,
    p_last_event_at: customer.updated_at ?? customer.created_at ?? null,
  });
  if (error) throw error;
  const { error: linkError } = await admin.rpc("link_paddle_customer", {
    p_email: customer.email,
    p_customer_id: customer.id,
    p_subscription_id: null,
  });
  if (linkError) throw linkError;
}

for (const subscription of subscriptions) {
  const item = subscription.items?.[0];
  const priceId = item?.price?.id;
  const productId = item?.price?.product_id;
  if (!priceId || !productId) continue;
  const { error } = await admin.rpc("upsert_paddle_subscription", {
    p_subscription_id: subscription.id,
    p_customer_id: subscription.customer_id,
    p_status: subscription.status,
    p_price_id: priceId,
    p_product_id: productId,
    p_scheduled_change_action: subscription.scheduled_change?.action ?? null,
    p_scheduled_change_at: subscription.scheduled_change?.effective_at ?? null,
    p_last_event_at: subscription.updated_at ?? subscription.created_at ?? null,
  });
  if (error) throw error;
  const customer = customers.find((row) => row.id === subscription.customer_id);
  if (customer?.email) {
    const { error: linkError } = await admin.rpc("link_paddle_customer", {
      p_email: customer.email,
      p_customer_id: customer.id,
      p_subscription_id: subscription.id,
    });
    if (linkError) throw linkError;
  }
}

process.stdout.write(
  JSON.stringify(
    {
      customers: customers.length,
      subscriptions: subscriptions.length,
      customer_ids: customers.map((row) => row.id),
      subscription_ids: subscriptions.map((row) => ({
        id: row.id,
        status: row.status,
      })),
    },
    null,
    2
  ) + "\n"
);
