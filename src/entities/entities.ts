export const ENTITY_LABELS = {
  User: "User",
  Article: "Article",
  Event: "Event",
  Subscription: "Subscription",
  Payment: "Payment"
} as const;

export type EntityModel = keyof typeof ENTITY_LABELS;
export type EntityName = (typeof ENTITY_LABELS)[EntityModel];

export const Entity = ENTITY_LABELS