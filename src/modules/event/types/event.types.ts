// Must match the event_status enum in src/prisma/contract.ts.
export enum EVENT_STATUS {
  PENDING = 'PENDING',
  RESOLVED = 'RESOLVED',
  REJECTED = 'REJECTED',
}

export const EVENT_STATUS_LIST = ["PENDING", "RESOLVED", "REJECTED"] as const;
