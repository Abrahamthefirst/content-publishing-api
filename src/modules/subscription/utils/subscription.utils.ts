export const SUBSCRIPTION_AMOUNT_MAPPING = {
  STARTER: 5000000,
  PRO: 1000000,
  ELITE: 2500000,
} as const;

// Must match the subscription_tier / subscription_status enums in src/prisma/contract.ts.
export type SubscriptionTier = keyof typeof SUBSCRIPTION_AMOUNT_MAPPING;
export const SUBSCRIPTION_TIER_LIST = Object.keys(
  SUBSCRIPTION_AMOUNT_MAPPING,
) as SubscriptionTier[];

export const SUBSCRIPTION_STATUS_LIST = [
  "PENDING",
  "ACTIVE",
  "CANCELLED",
  "EXPIRED",
] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUS_LIST)[number];
export function getSubscriptionAmount(tier: SubscriptionTier): number {
  return SUBSCRIPTION_AMOUNT_MAPPING[tier];
}
