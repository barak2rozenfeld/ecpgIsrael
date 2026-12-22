#!/usr/bin/env node
/**
 * Drive a sandbox Paddle checkout with Playwright.
 * Usage: node run-sandbox-checkout.mjs success|decline
 */
import { chromium } from "playwright";

const mode = process.argv[2] === "decline" ? "decline" : "success";
const email =
  mode === "decline"
    ? "sandbox-decline-e2e@example.com"
    : "ecpg.israel@gmail.com";
const card = mode === "decline" ? "4000000000000002" : "4242424242424242";

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

try {
  await page.goto("http://localhost:3000/prices", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Subscribe" }).first().click();

  const frame = page.frameLocator('iframe[name="paddle_frame"], iframe.paddle-frame, iframe').first();
  await frame.locator("#email, input[type='email']").first().waitFor({ timeout: 30000 });

  const emailField = frame.locator("#email, input[type='email']").first();
  if (await emailField.count()) {
    await emailField.fill(email);
  }

  const nameField = frame.locator("#cardHolder, input[name='cardHolder']").first();
  if (await nameField.count()) {
    await nameField.fill("Sandbox Tester");
  }

  const cardField = frame.getByLabel(/card number/i).or(frame.locator("#cardNumber, input[name='cardNumber']")).first();
  await cardField.fill(card);

  const expiry = frame.getByLabel(/expiry/i).or(frame.locator("#expiry, input[name='expiry']")).first();
  await expiry.fill("12/30");

  const cvv = frame.getByLabel(/cvv|security/i).or(frame.locator("#cvv, input[name='cvv']")).first();
  await cvv.fill("100");

  const submit = frame.getByRole("button", { name: /start your free trial|subscribe|pay|continue/i }).first();
  await submit.click();
  await page.waitForTimeout(2500);

  if (mode === "success") {
    try {
      await page.waitForURL(/\/welcome/, { timeout: 15000 });
    } catch {
      await submit.click();
      await page.waitForURL(/\/welcome/, { timeout: 30000 });
    }
    process.stdout.write(JSON.stringify({ mode, ok: true, url: page.url() }) + "\n");
  } else {
    await page.waitForTimeout(4000);
    const bodyText = await frame.locator("body").innerText().catch(() => "");
    const declined =
      /declin|fail|could not|unable|error|try another|not successful/i.test(bodyText);
    process.stdout.write(
      JSON.stringify({
        mode,
        ok: declined && !page.url().includes("/welcome"),
        url: page.url(),
        saw_decline_copy: declined,
        snippet: bodyText.replace(/\s+/g, " ").slice(0, 400),
      }) + "\n"
    );
  }
} catch (error) {
  process.stdout.write(
    JSON.stringify({ mode, ok: false, error: String(error), url: page.url() }) + "\n"
  );
  process.exitCode = 1;
} finally {
  await browser.close();
}
