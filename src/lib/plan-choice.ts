import { tierPriceId, tiers } from "@/lib/tiers";

/** A plan that is bought on the site. The organization plan is not one. */
export type BuyablePlan = "basic" | "guide";

export function buyablePlan(value: unknown) {
  if (value !== "basic" && value !== "guide") return null;
  const tier = tiers.find((entry) => entry.id === value);
  const priceId = tier ? tierPriceId(tier, "month") : undefined;
  if (!tier || !priceId) return null;
  return { id: value as BuyablePlan, name: tier.name, price: tier.price, priceId };
}
