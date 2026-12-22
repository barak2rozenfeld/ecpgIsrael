#!/usr/bin/env node
/**
 * Creates a sandbox client-side token if needed and writes it to .env.local.
 * Never prints the token value.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(scriptDir, "../../../..", ".env.local");

function parseEnv(text) {
  const values = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    values[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
  }
  return values;
}

function upsertEnv(text, updates) {
  let next = text;
  for (const [key, value] of Object.entries(updates)) {
    const pattern = new RegExp(`^${key}=.*$`, "m");
    if (pattern.test(next)) {
      next = next.replace(pattern, `${key}=${value}`);
    } else {
      next = `${next.replace(/\s*$/, "")}\n${key}=${value}\n`;
    }
  }
  return next;
}

const original = fs.readFileSync(envPath, "utf8");
const values = parseEnv(original);
const apiKey = values.PADDLE_SANDBOX_API_KEY;
if (!apiKey) {
  process.stderr.write("PADDLE_SANDBOX_API_KEY is empty in .env.local\n");
  process.exit(2);
}

let token = values.NEXT_PUBLIC_PADDLE_SANDBOX_CLIENT_TOKEN || "";
let tokenId = null;
let created = false;

if (!token.startsWith("test_")) {
  const response = await fetch("https://sandbox-api.paddle.com/client-tokens", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: "doch-hadrakha-sandbox-web",
      description: "Sandbox checkout token for the local דוח הדרכה site.",
    }),
  });
  const json = await response.json();
  if (!response.ok) {
    process.stderr.write(
      `${JSON.stringify({ error: "create_failed", status: response.status, body: json }, null, 2)}\n`
    );
    process.exit(1);
  }
  token = json.data?.token ?? "";
  tokenId = json.data?.id ?? null;
  created = true;
}

if (!token.startsWith("test_")) {
  process.stderr.write("Sandbox client token was not created.\n");
  process.exit(1);
}

const updated = upsertEnv(original, {
  NEXT_PUBLIC_PADDLE_SANDBOX_CLIENT_TOKEN: token,
  NEXT_PUBLIC_PADDLE_ENV: "sandbox",
  PADDLE_ENV: "sandbox",
});
fs.writeFileSync(envPath, updated);

process.stdout.write(
  `${JSON.stringify(
    {
      created,
      tokenId,
      tokenPrefix: "test_",
      env: "sandbox",
      liveClientTokenPreserved: Boolean(values.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN),
    },
    null,
    2
  )}\n`
);
