import {
  SUBSCRIPTION_AMOUNT_MAPPING,
  type SubscriptionStatus,
  type SubscriptionTier,
} from "./subscription.utils";

// Rules (decided 2026-11-06):
// - A user with a current subscription renews that same row; each paid
//   renewal adds the next period after the current endDate.
// - No current subscription (none, never paid, or lapsed) → a new row.
// - No tier change while current: downgrades wait until it expires.
//   Upgrades are also blocked until a mid-period upgrade policy is decided.
// - Cancelling keeps access until endDate (status stays ACTIVE, cancelledAt set).

type SubscriptionLike = {
  id: string;
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  endDate: Date | null;
};

export type SubscribeDecision =
  | { action: "create" }
  | { action: "renew"; subscriptionId: string }
  | {
      action: "reject";
      reason: "DOWNGRADE_WHILE_ACTIVE" | "UPGRADE_WHILE_ACTIVE";
      currentTier: SubscriptionTier;
      endDate: Date;
    };

/** Tiers are ranked by price. */
export function compareTiers(a: SubscriptionTier, b: SubscriptionTier): number {
  return SUBSCRIPTION_AMOUNT_MAPPING[a] - SUBSCRIPTION_AMOUNT_MAPPING[b];
}

/** Grants access right now: ACTIVE with an endDate in the future. */
export function isCurrent(sub: SubscriptionLike, now: Date): boolean {
  return (
    sub.status === "ACTIVE" &&
    sub.endDate !== null &&
    sub.endDate.getTime() > now.getTime()
  );
}

export function decideSubscribeAction(
  current: SubscriptionLike | null | undefined,
  requestedTier: SubscriptionTier,
  now: Date = new Date(),
): SubscribeDecision {
  if (!current || !isCurrent(current, now)) {
    return { action: "create" };
  }

  const cmp = compareTiers(requestedTier, current.tier);
  if (cmp === 0) {
    // I will need to calculate how renewal will work with the subscription date end time
    return { action: "renew", subscriptionId: current.id };
  }


  return {
    action: "reject",
    reason: cmp < 0 ? "DOWNGRADE_WHILE_ACTIVE" : "UPGRADE_WHILE_ACTIVE",
    currentTier: current.tier,
    endDate: current.endDate!,
  };
}
