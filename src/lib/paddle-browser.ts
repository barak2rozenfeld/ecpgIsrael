"use client";

import { initializePaddle, type Paddle } from "@paddle/paddle-js";
import {
  isPaddleConfigured,
  paddleClientToken,
  paddleEnvironment,
} from "@/lib/paddle";

let paddlePromise: Promise<Paddle | undefined> | null = null;
let loadedCustomerId: string | null = null;

function retainCustomerId(paddleCustomerId?: string | null) {
  return paddleCustomerId?.startsWith("ctm_") ? paddleCustomerId : null;
}

export function loadPaddle(paddleCustomerId?: string | null) {
  if (!isPaddleConfigured) {
    return Promise.resolve(undefined);
  }

  const nextCustomerId = retainCustomerId(paddleCustomerId);
  if (!paddlePromise || loadedCustomerId !== nextCustomerId) {
    loadedCustomerId = nextCustomerId;
    paddlePromise = initializePaddle({
      token: paddleClientToken,
      environment: paddleEnvironment,
      pwCustomer: nextCustomerId ? { id: nextCustomerId } : {},
    });
  }
  return paddlePromise;
}
