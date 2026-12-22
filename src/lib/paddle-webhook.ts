import {
  EventName,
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
