import { HttpResponse } from "@nestjs/http-client";

export type PaystackEvents =
  | "customeridentification.failed"
  | "customeridentification.success"
  | "charge.dispute.create"
  | "charge.dispute.remind"
  | "charge.dispute.resolve"
  | "dedicatedaccount.assign.failed"
  | "dedicatedaccount.assign.success"
  | "invoice.create"
  | "invoice.payment_failed"
  | "invoice.update"
  | "paymentrequest.pending"
  | "paymentrequest.success"
  | "refund.failed"
  | "refund.pending"
  | "refund.processed"
  | "refund.processing"
  | "subscription.create"
  | "charge.success"
  | "transfer.success"
  | "transfer.failed"
  | "transfer.reversed";

export type PaystackInitializeTransactionResData = {
  authorization_url: string;
  access_code: string;
  reference: string;
};
export type PaystackInitializeTransactionRes = {
  status: boolean;
  message: string;
  data: PaystackInitializeTransactionResData;
};

// Paystack's transaction statuses; also the payment_status enum in src/prisma/contract.ts.
export const PAYMENT_STATUS_LIST = [
  "pending",
  "ongoing",
  "processing",
  "queued",
  "success",
  "failed",
  "abandoned",
  "reversed",
] as const;
export type PaystackTransactionStatus = (typeof PAYMENT_STATUS_LIST)[number];

export type PaystackTransactionLog = {
  start_time: number;
  time_spent: number;
  attempts: number;
  errors: number;
  success: boolean;
  mobile: boolean;
  input: unknown[];
  history: { type: string; message: string; time: number }[];
};

export type PaystackAuthorization = {
  authorization_code: string;
  bin: string;
  last4: string;
  exp_month: string;
  exp_year: string;
  channel: string;
  card_type: string;
  bank: string;
  country_code: string;
  brand: string;
  reusable: boolean;
  signature: string;
  account_name: string | null;
};

export type PaystackCustomer = {
  id: number;
  first_name: string | null;
  last_name: string | null;
  email: string;
  customer_code: string;
  phone: string | null;
  metadata: Record<string, unknown> | null;
  risk_action: string;
  international_format_phone: string | null;
};

export type PaystackVerifyTransactionResData = {
  id: number;
  domain: "test" | "live";
  status: PaystackTransactionStatus;
  reference: string;
  receipt_number: string | null;
  // in kobo; may differ from requested_amount when fees are passed to the customer
  amount: number;
  message: string | null;
  gateway_response: string;
  paid_at: string | null;
  created_at: string;
  channel: string;
  currency: string;
  ip_address: string | null;
  // Paystack sends "" when no metadata was attached at initialize
  metadata: PaystackMetadata | "" | null;
  log: PaystackTransactionLog | null;
  fees: number | null;
  fees_split: unknown;
  authorization: PaystackAuthorization;
  customer: PaystackCustomer;
  plan: unknown;
  split: Record<string, unknown>;
  order_id: string | null;
  paidAt: string | null;
  createdAt: string;
  requested_amount: number;
  pos_transaction_data: unknown;
  source: unknown;
  fees_breakdown: unknown;
  connect: unknown;
  transaction_date: string;
  plan_object: Record<string, unknown>;
  subaccount: Record<string, unknown>;
};
export type PaystackVerifyTransactionRes = {
  status: boolean;
  message: string;
  data: PaystackVerifyTransactionResData;
};

export type PaystackCreateSubaccountInput = {
  business_name: string;
  /** Bank code (from List Banks), e.g. "044" — not the bank name. */
  settlement_bank: string;
  account_number: string;
  percentage_charge: number;
  description?: string;
  primary_contact_email?: string;
  primary_contact_name?: string;
  primary_contact_phone?: string;
  /** Sent to Paystack as a JSON string. */
  metadata?: PaystackMetadata;
};

export type PaystackSubaccount = {
  id: number;
  integration: number;
  domain: string;
  /** Pass this as `subaccount` when initializing a split transaction. */
  subaccount_code: string;
  business_name: string;
  description: string | null;
  primary_contact_name: string | null;
  primary_contact_email: string | null;
  primary_contact_phone: string | null;
  metadata: PaystackMetadata | string | null;
  percentage_charge: number;
  is_verified: boolean;
  /** Paystack returns the bank name here, not the code that was sent. */
  settlement_bank: string;
  account_number: string;
  settlement_schedule: string;
  active: boolean;
  migrate: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PaystackCreateSubaccountRes = {
  status: boolean;
  message: string;
  data: PaystackSubaccount;
};

export type PaystackSplitBearer = "account" | "subaccount";

/** Body for POST /transferrecipient (Nigerian bank account by default). */
export type PaystackCreateTransferRecipientInput = {
  name: string;
  account_number: string;
  bank_code: string;
  /** Defaults to "nuban" (Nigerian bank account). */
  type?: "nuban" | "mobile_money" | "basa";
  /** Defaults to "NGN". */
  currency?: string;
  description?: string;
  metadata?: Record<string, unknown>;
};

export type PaystackCreateTransferRecipientRes = {
  status: boolean;
  message: string;
  data: {
    id: number;
    /** Use this as `recipient` when initiating transfers. */
    recipient_code: string;
    name: string;
    type: string;
    currency: string;
    active: boolean;
    details: {
      account_number: string;
      account_name: string | null;
      bank_code: string;
      bank_name: string;
    };
  };
};

/** Body for POST /transfer. Always sent with source "balance". */
export type PaystackInitiateTransferInput = {
  /** In the currency's subunit (kobo for NGN). */
  amount: number;
  /** recipient_code from createTransferRecipient. */
  recipient: string;
  /** Unique per payout, 16–100 chars; reuse it on retries to avoid paying twice. */
  reference: string;
  reason?: string;
  currency?: string;
};

export type PaystackTransferStatus =
  | "pending"
  | "success"
  | "failed"
  | "reversed"
  | "otp"
  | "abandoned"
  | "blocked"
  | "rejected"
  | "received";

export type PaystackInitiateTransferRes = {
  status: boolean;
  message: string;
  data: {
    id: number;
    transfer_code: string;
    reference: string;
    amount: number;
    currency: string;
    status: PaystackTransferStatus;
    reason: string | null;
    recipient: number;
    createdAt: string;
    updatedAt: string;
  };
};

export type PaystackBank = {
  id: number;
  name: string;
  slug: string;
  /** The value to send as bank_code / settlement_bank. */
  code: string;
  longcode: string;
  gateway: string | null;
  pay_with_bank: boolean;
  active: boolean;
  is_deleted: boolean;
  country: string;
  currency: string;
  type: string;
};

export type PaystackListBanksRes = {
  status: boolean;
  message: string;
  data: PaystackBank[];
  meta?: { next: string | null; previous: string | null; perPage: number };
};

/**
 * Body Paystack POSTs to the webhook. Only `event` and the transaction
 * reference are used, and only as hints: the transaction is re-fetched from
 * Paystack before anything is changed. Charge events carry the reference in
 * `data.reference`; refund events may carry it in `data.transaction_reference`
 * or `data.transaction.reference`.
 */
export type PaystackWebhookEvent = {
  event: PaystackEvents | (string & {});
  data?: {
    reference?: string;
    transaction_reference?: string;
    transaction?: { reference?: string } & Record<string, unknown>;
  } & Record<string, unknown>;
};

export type ChargeOutcome =
  | "IGNORED_EVENT"
  | "NOT_SUCCESSFUL"
  | "UNKNOWN_REFERENCE"
  | "AMOUNT_MISMATCH"
  | "ALREADY_PROCESSED"
  | "APPLIED";

export type RefundOutcome =
  /** Paystack doesn't report the transaction as reversed (e.g. a partial refund). */
  | "NOT_REVERSED"
  | "UNKNOWN_REFERENCE"
  | "ALREADY_PROCESSED"
  | "APPLIED";

export type PaystackEventOutcome =
  | ChargeOutcome
  | RefundOutcome
  /** Recorded in the logs only; nothing in the database changes. */
  | "LOGGED";

export type PaystackCustomField = {
  display_name: string;
  variable_name: string;
  value: string | number;
};
export type PaystackMetadata = {
  custom_fields?: PaystackCustomField[];
  [key: string]: unknown;
};
