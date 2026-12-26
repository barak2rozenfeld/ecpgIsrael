import { syncBillingByEmail } from "@/lib/paddle-sync";
import { withinRateLimit } from "@/lib/rate-limit";

/**
 * A webhook can arrive late or be missed. Opening the account area reads the
 * subscription from Paddle, at most once in ten minutes for each account.
 */
export async function refreshBilling(userId: string, email: string) {
  try {
    const due = await withinRateLimit({
      scope: "billing-refresh",
      id: userId,
      windowSeconds: 600,
      max: 1,
    });
    if (due) await syncBillingByEmail(email.trim().toLowerCase());
  } catch (error) {
    console.error("Billing refresh failed", (error as Error).message);
  }
}
