#!/usr/bin/env node
/**
 * Local Paddle helper for the paddle agent.
 * Loads .env.local from the project root and never prints secret values.
 *
 * Usage:
 *   node .cursor/skills/paddle/scripts/paddle-local.mjs status
 *   node .cursor/skills/paddle/scripts/paddle-local.mjs api GET /products
 *   node .cursor/skills/paddle/scripts/paddle-local.mjs api POST /prices '{"product_id":"..."}'
 *   node .cursor/skills/paddle/scripts/paddle-local.mjs api --sandbox GET /
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PADDLE_KEYS = [
  "NEXT_PUBLIC_PADDLE_CLIENT_TOKEN",
  "NEXT_PUBLIC_PADDLE_SANDBOX_CLIENT_TOKEN",
  "NEXT_PUBLIC_PADDLE_ENV",
  "PADDLE_ENV",
  "PADDLE_API_KEY",
  "PADDLE_WEBHOOK_SECRET",
  "PADDLE_SANDBOX_WEBHOOK_SECRET",
  "PADDLE_SANDBOX_API_KEY",
];

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const retzefRoot = path.resolve(scriptDir, "../../../..");

function findEnvFile() {
  const candidates = [
    path.join(retzefRoot, ".env.local"),
    path.resolve(process.cwd(), ".env.local"),
    path.resolve(process.cwd(), ".env.local"),
  ];
  return candidates.find((file) => fs.existsSync(file)) ?? null;
}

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

function loadEnv() {
  const file = findEnvFile();
  if (!file) {
    return { file: null, values: {} };
  }
  return { file, values: parseEnv(fs.readFileSync(file, "utf8")) };
}

function keyState(value) {
  if (value == null || String(value).trim() === "") return "empty";
  return "set";
}

function printStatus() {
  const { file, values } = loadEnv();
  const report = {
    envFile: file ? path.basename(file) : null,
    envFound: Boolean(file),
    keys: Object.fromEntries(
      PADDLE_KEYS.map((key) => [key, keyState(values[key])])
    ),
    environment:
      values.NEXT_PUBLIC_PADDLE_ENV === "sandbox" || values.PADDLE_ENV === "sandbox"
        ? "sandbox"
        : "production",
    apiBase:
      values.NEXT_PUBLIC_PADDLE_ENV === "sandbox" || values.PADDLE_ENV === "sandbox"
        ? "https://sandbox-api.paddle.com"
        : "https://api.paddle.com",
    liveTokenPrefix: String(values.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN || "").startsWith("live_")
      ? "live_"
      : values.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN
        ? "unexpected"
        : "empty",
    sandboxTokenPrefix: String(values.NEXT_PUBLIC_PADDLE_SANDBOX_CLIENT_TOKEN || "").startsWith("test_")
      ? "test_"
      : values.NEXT_PUBLIC_PADDLE_SANDBOX_CLIENT_TOKEN
        ? "unexpected"
        : "empty",
  };
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

async function callApi(method, apiPath, bodyText, forceSandbox) {
  const { values } = loadEnv();
  const sandbox =
    forceSandbox ||
    values.NEXT_PUBLIC_PADDLE_ENV === "sandbox" ||
    values.PADDLE_ENV === "sandbox";
  const apiKey = sandbox
    ? values.PADDLE_SANDBOX_API_KEY || values.PADDLE_API_KEY
    : values.PADDLE_API_KEY;

  if (!apiKey) {
    process.stderr.write(
      JSON.stringify({
        error: "missing_api_key",
        message: sandbox
          ? "PADDLE_SANDBOX_API_KEY is empty in .env.local."
          : "PADDLE_API_KEY is empty in .env.local. Use the paddle-live MCP connection instead.",
      }) + "\n"
    );
    process.exit(2);
  }

  const base = sandbox
    ? "https://sandbox-api.paddle.com"
    : "https://api.paddle.com";
  const url = `${base}${apiPath.startsWith("/") ? apiPath : `/${apiPath}`}`;
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    Accept: "application/json",
  };

  const init = { method: method.toUpperCase(), headers };
  if (bodyText) {
    headers["Content-Type"] = "application/json";
    init.body = bodyText;
  }

  const response = await fetch(url, init);
  const text = await response.text();
  process.stdout.write(
    `${JSON.stringify(
      {
        status: response.status,
        ok: response.ok,
        body: text ? JSON.parse(text) : null,
      },
      // Webhook secrets come back from the notification settings endpoint.
      (key, value) => (/secret/i.test(key) && value ? "[hidden]" : value),
      2
    )}\n`
  );
  if (!response.ok) process.exit(1);
}

const [command, ...rest] = process.argv.slice(2);

if (!command || command === "status") {
  printStatus();
} else if (command === "api") {
  const forceSandbox = rest[0] === "--sandbox";
  const args = forceSandbox ? rest.slice(1) : rest;
  const method = args[0];
  const apiPath = args[1];
  let bodyText = args[2];
  if (!method || !apiPath) {
    process.stderr.write("Usage: paddle-local.mjs api [--sandbox] METHOD /path [json|@file]\n");
    process.exit(1);
  }
  if (bodyText?.startsWith("@")) {
    bodyText = fs.readFileSync(path.resolve(bodyText.slice(1)), "utf8");
  }
  await callApi(method, apiPath, bodyText, forceSandbox);
} else if (command === "verify") {
  await verifyCatalogs();
} else {
  process.stderr.write(
    "Usage: paddle-local.mjs status | verify | api [--sandbox] METHOD /path [json]\n"
  );
  process.exit(1);
}

async function paddleGet(base, apiKey, apiPath) {
  const response = await fetch(`${base}${apiPath}`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
    },
  });
  const json = await response.json();
  return { ok: response.ok, status: response.status, json };
}

async function verifyCatalogs() {
  const { values } = loadEnv();
  const sandbox = values.NEXT_PUBLIC_PADDLE_ENV === "sandbox" || values.PADDLE_ENV === "sandbox";
  const report = {
    siteEnvironment: sandbox ? "sandbox" : "production",
    liveTokenPrefix: String(values.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN || "").startsWith("live_")
      ? "live_"
      : "missing_or_unexpected",
    sandboxTokenPrefix: String(values.NEXT_PUBLIC_PADDLE_SANDBOX_CLIENT_TOKEN || "").startsWith(
      "test_"
    )
      ? "test_"
      : "missing_or_unexpected",
    sandbox: null,
    live: null,
    problems: [],
  };

  if (sandbox && report.sandboxTokenPrefix !== "test_") {
    report.problems.push("Sandbox mode needs a test_ client token.");
  }
  if (!sandbox && report.liveTokenPrefix !== "live_") {
    report.problems.push("Live mode needs a live_ client token.");
  }

  if (values.PADDLE_SANDBOX_API_KEY) {
    const products = await paddleGet(
      "https://sandbox-api.paddle.com",
      values.PADDLE_SANDBOX_API_KEY,
      "/products?status=active&include=prices"
    );
    const expected = {
      "דוח הדרכה בסיסי": ["pri_01maftwc86d5avy27xdtt8bptv"],
      "דוח הדרכה מקצועי": ["pri_01mammp5gje3qytx87626mdhjj"],
    };
    const found = {};
    for (const product of products.json.data ?? []) {
      found[product.name] = (product.prices ?? []).map((price) => price.id);
    }
    report.sandbox = {
      ok: products.ok,
      products: Object.keys(found),
    };
    const expectedAmounts = {
      pri_01maftwc86d5avy27xdtt8bptv: { amount: "2900", currency: "ILS" },
      pri_01mammp5gje3qytx87626mdhjj: { amount: "4900", currency: "ILS" },
      pri_01maftwcr6dta4t4whsy6ajtr1: { amount: "3900", currency: "ILS" },
    };
    for (const [name, ids] of Object.entries(expected)) {
      for (const id of ids) {
        if (!(found[name] ?? []).includes(id)) {
          report.problems.push(`Sandbox catalog is missing ${name} price ${id}.`);
        }
      }
    }
    for (const product of products.json.data ?? []) {
      for (const price of product.prices ?? []) {
        const expectedAmount = expectedAmounts[price.id];
        if (!expectedAmount) continue;
        if (
          price.unit_price?.amount !== expectedAmount.amount ||
          price.unit_price?.currency_code !== expectedAmount.currency
        ) {
          report.problems.push(
            `Sandbox price ${price.id} is not ${expectedAmount.amount} ${expectedAmount.currency}.`
          );
        }
      }
    }

    const checkoutUrl = await paddleGet(
      "https://sandbox-api.paddle.com",
      values.PADDLE_SANDBOX_API_KEY,
      "/settings/checkout-url"
    );
    report.sandbox.defaultPaymentLink = checkoutUrl.json?.data?.default_url ?? null;
    if (!report.sandbox.defaultPaymentLink) {
      report.problems.push("Sandbox default payment link is empty, so checkout will fail.");
    }
  } else {
    report.problems.push("PADDLE_SANDBOX_API_KEY is empty, so sandbox catalog was not checked.");
  }

  const tiersPath = path.join(retzefRoot, "src/lib/tiers.ts");
  if (fs.existsSync(tiersPath)) {
    const tiersSource = fs.readFileSync(tiersPath, "utf8");
    const liveBlock = tiersSource.split("export const sandboxTiers")[0] ?? "";
    const sandboxBlock = tiersSource.split("export const sandboxTiers")[1] ?? "";
    const liveIds = ["pri_01mafmrqrje4dhx9kxegaf3tg4", "pri_01mammnyqrbh2j5mtv6vafzdev"];
    const sandboxIds = [
      "pri_01maftwc86d5avy27xdtt8bptv",
      "pri_01mammp5gje3qytx87626mdhjj",
    ];
    for (const id of liveIds) {
      if (!liveBlock.includes(id)) report.problems.push(`Live tiers are missing ${id}.`);
      if (sandboxBlock.includes(id)) report.problems.push(`Sandbox tiers include live price ${id}.`);
    }
    for (const id of sandboxIds) {
      if (!sandboxBlock.includes(id)) report.problems.push(`Sandbox tiers are missing ${id}.`);
      if (liveBlock.includes(id)) report.problems.push(`Live tiers include sandbox price ${id}.`);
    }
  }

  report.live = {
    checkedLocally: Boolean(values.PADDLE_API_KEY),
    note: values.PADDLE_API_KEY
      ? "Live API key is set."
      : "Live catalog is checked with the paddle-live MCP, because PADDLE_API_KEY is empty locally.",
  };

  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (report.problems.length) process.exit(1);
}
