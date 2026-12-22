import { getPaddleInstance, paddleWebhookSecret } from "@/lib/paddle-server";
import { isPaddleWebhookSource } from "@/lib/paddle-ips";
import { processEvent } from "@/lib/paddle-webhook";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    if (!(await isPaddleWebhookSource(request))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }
  } catch (error) {
    console.error("Webhook IP check failed:", error);
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const signature = request.headers.get("paddle-signature") ?? "";
  const rawBody = await request.text();
  const secret = paddleWebhookSecret();

  if (!signature || !rawBody) {
    return Response.json(
      { error: "Missing signature or body" },
      { status: 400 }
    );
  }

  if (!secret) {
    return Response.json(
      { error: "Webhook secret is not configured" },
      { status: 500 }
    );
  }

  try {
    const paddle = getPaddleInstance();
    const eventData = await paddle.webhooks.unmarshal(
      rawBody,
      secret,
      signature
    );

    if (eventData) {
      await processEvent(eventData);
    }

    return Response.json({ received: true });
  } catch (error) {
    console.error("Webhook error:", error);
    return Response.json({ error: "Internal error" }, { status: 500 });
  }
}
