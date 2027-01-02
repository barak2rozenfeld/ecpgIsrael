import Anthropic from "@anthropic-ai/sdk";
import { emptyReportForm } from "@/lib/report-form";

/**
 * Hili's chat on the Claude API. It is used only when HILI_CHAT_PROVIDER is
 * "anthropic". Recordings are still transcribed by OpenAI.
 */

export function usesClaude() {
  return process.env.HILI_CHAT_PROVIDER?.trim().toLowerCase() === "anthropic";
}

export function claudeModel() {
  return process.env.ANTHROPIC_CHAT_MODEL?.trim() || "claude-haiku-5-5";
}

const text = { type: "string" } as const;
const flag = { type: "boolean" } as const;

function object(properties: Record<string, unknown>) {
  return {
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  };
}

/** The same structure that the system prompt describes, enforced by the API. */
function answerSchema() {
  return object({
    reply: text,
    offTopic: flag,
    changes: {
      type: "array",
      items: object({
        field: { type: "string", enum: Object.keys(emptyReportForm()) },
        mode: { type: "string", enum: ["append", "replace", "clear"] },
        text,
      }),
    },
    missing: { type: "array", items: text },
    readyForForm: flag,
    action: {
      type: "string",
      enum: ["fill", "search", "open", "new", "continue", "export", "visit"],
    },
    reportId: text,
    delivery: { type: "string", enum: ["pdf", "word", "email", "whatsapp", "print", "any"] },
    search: object({
      kindergarten: text,
      instructor: text,
      from: text,
      to: text,
      keywords: { type: "array", items: text },
      section: text,
      order: { type: "string", enum: ["newest", "oldest"] },
      limit: { type: "integer" },
      skip: { type: "integer" },
      count: flag,
      question: flag,
      current: flag,
      unapproved: flag,
    }),
  });
}

function client(timeout: number) {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) throw new Error("missing_provider_key");
  // No retries: the chat route has a fixed deadline.
  return new Anthropic({ apiKey, timeout, maxRetries: 0 });
}

type ProviderError = Error & { status?: number };

/** The same error names that the OpenAI calls use, so the routes stay as they are. */
function claudeError(error: unknown): ProviderError {
  if (error instanceof Anthropic.APIConnectionTimeoutError) {
    return new Error("reply_timeout");
  }
  if (error instanceof Anthropic.APIError) {
    const quota =
      error.type === "billing_error" || /credit balance is too low/i.test(error.message);
    const mapped: ProviderError = new Error(quota ? "provider_quota" : "provider_error");
    mapped.status = error.status;
    return mapped;
  }
  return new Error("provider_error");
}

export async function askClaude(options: {
  /** The fixed instructions, which are cached between messages. */
  instructions: string;
  /** What changes between requests: the form, the date, the saved reports. */
  context: string[];
  messages: { role: "user" | "assistant"; content: string }[];
  timeoutMs: number;
}) {
  const model = claudeModel();
  // The conversation sent to Claude starts with the user.
  const first = options.messages.findIndex((message) => message.role === "user");
  // Server-side fallback answers with another model if this one declines.
  const withFallback = /^claude-(opus|sonnet)-5/.test(model);

  const response = await client(options.timeoutMs)
    .beta.messages.create({
      model,
      max_tokens: 16000,
      ...(withFallback
        ? { betas: ["server-side-fallback-2026-07-01" as const], fallbacks: "default" as const }
        : {}),
      output_config: {
        // Haiku 4.5 does not take an effort level.
        ...(model.startsWith("claude-haiku-4") ? {} : { effort: "low" as const }),
        format: { type: "json_schema", schema: answerSchema() },
      },
      system: [
        { type: "text", text: options.instructions, cache_control: { type: "ephemeral" } },
        ...options.context.map((item) => ({ type: "text" as const, text: item })),
      ],
      messages: options.messages.slice(Math.max(0, first)),
    })
    .catch((error: unknown) => {
      throw claudeError(error);
    });

  // A reply that was cut in the middle would silently lose part of the visit.
  if (response.stop_reason === "max_tokens") throw new Error("reply_too_long");
  if (response.stop_reason === "refusal" || response.stop_reason === "schema_enforcement_failed") {
    throw new Error("reply_unusable");
  }
  return {
    text: response.content.map((block) => (block.type === "text" ? block.text : "")).join(""),
    model: response.model,
    usage: response.usage,
  };
}

/** A very short request, so that an empty balance is seen before the user writes. */
export async function pingClaude() {
  const model = claudeModel();
  await client(8_000)
    .messages.create({
      model,
      max_tokens: 16,
      messages: [{ role: "user", content: "ping" }],
    })
    .catch((error: unknown) => {
      if (error instanceof Anthropic.RateLimitError) return;
      throw claudeError(error);
    });
}
