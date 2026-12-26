import { getPaddleInstance } from "@/lib/paddle-server";
import { isPaddleConfigured } from "@/lib/paddle";

export type ConfirmedPayment = {
  status: string;
  /** Shown partly hidden, so a shared screen does not show the full address. */
  maskedEmail: string | null;
};

function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  if (!name || !domain) return null;
  const visible = name.slice(0, Math.min(2, name.length));
  return `${visible}${"•".repeat(Math.max(3, name.length - visible.length))}@${domain}`;
}

/** Read a finished payment. The id is not a secret, and nothing is changed. */
export async function confirmedPayment(
  transactionId: string | undefined
): Promise<ConfirmedPayment | null> {
  if (!transactionId || !/^txn_[a-z0-9]+$/i.test(transactionId)) return null;
  if (!isPaddleConfigured) return null;
  try {
    const paddle = getPaddleInstance();
    const transaction = await paddle.transactions.get(transactionId);
    if (!["completed", "paid", "billed"].includes(transaction.status)) return null;
    let maskedEmail: string | null = null;
    if (transaction.customerId) {
      const customer = await paddle.customers.get(transaction.customerId);
      maskedEmail = customer.email ? maskEmail(customer.email) : null;
    }
    return { status: transaction.status, maskedEmail };
  } catch {
    return null;
  }
}
