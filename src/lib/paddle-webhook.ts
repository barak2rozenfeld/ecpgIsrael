import {
  EventName,
  type AdjustmentCreatedEvent,
  type AdjustmentUpdatedEvent,
  type CustomerCreatedEvent,
  type CustomerUpdatedEvent,
  type EventEntity,
  type SubscriptionCanceledEvent,
  type SubscriptionCreatedEvent,
  type SubscriptionUpdatedEvent,
  type TransactionCompletedEvent,
} from "@paddle/paddle-node-sdk";
import {
  ensureCustomer,
  saveCustomer,
  saveSubscription,
  syncSubscriptionFromPaddle,
} from "@/lib/paddle-sync";
import { getPaddleInstance } from "@/lib/paddle-server";

export async function processEvent(event: EventEntity) {
  switch (event.eventType) {
    case EventName.SubscriptionCreated:
    case EventName.SubscriptionUpdated:
    case EventName.SubscriptionCanceled:
      return handleSubscription(event);
    case EventName.CustomerCreated:
    case EventName.CustomerUpdated:
      return handleCustomer(event);
    case EventName.TransactionCompleted:
      return handleTransactionCompleted(event);
    case EventName.AdjustmentCreated:
    case EventName.AdjustmentUpdated:
      return handleAdjustment(event);
    default:
      return;
  }
}

async function handleSubscription(
  event:
    | SubscriptionCreatedEvent
    | SubscriptionUpdatedEvent
    | SubscriptionCanceledEvent
) {
  await saveSubscription(event.data, event.occurredAt);
}

async function handleCustomer(
  event: CustomerCreatedEvent | CustomerUpdatedEvent
) {
  await saveCustomer(event.data, event.occurredAt);
}

/**
 * A full refund (or a full chargeback) of the payment for the running period
 * also ends the subscription. Without this the access stays open and the next
 * month is still charged. Partial refunds and refunds of old months are left
 * alone.
 */
async function handleAdjustment(event: AdjustmentCreatedEvent | AdjustmentUpdatedEvent) {
  const { action, type, status, subscriptionId, transactionId } = event.data;
  if (action !== "refund" && action !== "chargeback") return;
  if (type !== "full" || status !== "approved" || !subscriptionId) return;

  const paddle = getPaddleInstance();
  const transaction = await paddle.transactions.get(transactionId);
  // A refunded plan change difference does not end the whole subscription.
  if (transaction.origin === "subscription_update") return;
  // The date of the request decides, not the date of the approval: a refund
  // asked for on the last days can be approved after the next renewal.
  const periodEnd = transaction.billingPeriod?.endsAt;
  if (periodEnd && Date.parse(periodEnd) <= Date.parse(event.data.createdAt)) return;

  const subscription = await paddle.subscriptions.get(subscriptionId);
  if (subscription.status !== "canceled") {
    await paddle.subscriptions.cancel(subscriptionId, { effectiveFrom: "immediately" });
    if (periodEnd && Date.parse(periodEnd) <= Date.now()) {
      console.warn(
        `Refund approved after a renewal, check that the new charge is refunded too: ${subscriptionId}`
      );
    }
  }
  await syncSubscriptionFromPaddle(subscriptionId, new Date().toISOString());
}

async function handleTransactionCompleted(event: TransactionCompletedEvent) {
  if (event.data.customerId) {
    await ensureCustomer(event.data.customerId, event.occurredAt);
  }
  if (event.data.subscriptionId) {
    await syncSubscriptionFromPaddle(
      event.data.subscriptionId,
      event.occurredAt
    );
  }
}
