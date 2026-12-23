"use client";

import type { Paddle } from "@paddle/paddle-js";

const PADDLE_LOCALES = new Set([
  "ar",
  "zh-Hans",
  "zh-TW",
  "da",
  "nl",
  "en",
  "fr",
  "de",
  "it",
  "ja",
  "ko",
  "no",
  "pl",
  "pt",
  "pt-BR",
  "tr",
  "ru",
  "es",
  "sv",
]);

export function checkoutLocale() {
  if (typeof navigator === "undefined") return undefined;
  const language = navigator.language || "";
  if (PADDLE_LOCALES.has(language)) return language;
  const short = language.split("-")[0];
  if (PADDLE_LOCALES.has(short)) return short;
  return undefined;
}

let escapeBound = false;

export function bindCheckoutEscape(paddle: Paddle) {
  if (escapeBound) return;
  escapeBound = true;
  window.addEventListener("keydown", (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    paddle.Checkout.close();
  });
}
