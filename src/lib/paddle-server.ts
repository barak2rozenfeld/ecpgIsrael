import { Environment, LogLevel, Paddle } from "@paddle/paddle-node-sdk";
import { isSandbox, paddleEnvironment } from "@/lib/paddle";

let cached: Paddle | null = null;

export function paddleApiKey() {
  if (isSandbox) {
    const key = process.env.PADDLE_SANDBOX_API_KEY ?? "";
    if (!key) {
      throw new Error("PADDLE_SANDBOX_API_KEY is not set");
    }
    return key;
  }

  const key = process.env.PADDLE_API_KEY ?? "";
  if (!key) {
    throw new Error("PADDLE_API_KEY is not set");
  }
  return key;
}

/** Destination signing secret. This is not the API key. */
export function paddleWebhookSecret() {
  if (isSandbox) {
    return (
      process.env.PADDLE_SANDBOX_WEBHOOK_SECRET ||
      process.env.PADDLE_WEBHOOK_SECRET ||
      ""
    );
  }
  return process.env.PADDLE_WEBHOOK_SECRET ?? "";
}

export function getPaddleInstance() {
  if (cached) return cached;

  cached = new Paddle(paddleApiKey(), {
    environment:
      paddleEnvironment === "sandbox"
        ? Environment.sandbox
        : Environment.production,
    logLevel: LogLevel.error,
  });
  return cached;
}
