export const SUBSCRIPTION_AMOUNT_MAPPING = {
  STARTER: 5000000,
  PRO: 1000000,
  ELITE: 2500000,
} as const;

export type SubscriptionTier = keyof typeof SUBSCRIPTION_AMOUNT_MAPPING;
export function getSubscriptionAmount(tier: SubscriptionTier): number {
  return SUBSCRIPTION_AMOUNT_MAPPING[tier];
}
