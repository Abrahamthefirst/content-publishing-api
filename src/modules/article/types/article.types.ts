// Must match the article_event / article_status enums in src/prisma/contract.ts.
export const ARTICLE_EVENT_LIST = [
  "DRAFT_ARTICLE",
  "SUBMIT_ARTICLE",
  "REVIEW_ARTICLE",
  "PUBLISH_ARTICLE",
  "REJECT_ARTICLE",
  "RESUBMIT_ARTICLE",
  "ARCHIVE_ARTICLE",
] as const;
export type ARTICLE_EVENT = (typeof ARTICLE_EVENT_LIST)[number];

export const ARTICLE_STATUS_LIST = [
  "DRAFTED",
  "PENDING_REVIEW",
  "PUBLISHED",
  "REJECTED",
  "RESUBMITTED",
  "ARCHIVED",
] as const;
export type ARTICLE_STATUS = (typeof ARTICLE_STATUS_LIST)[number];
