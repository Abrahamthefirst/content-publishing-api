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

export type PaystackCustomField = {
  display_name: string;
  variable_name: string;
  value: string | number;
};
export type PaystackMetadata = {
  custom_fields?: PaystackCustomField[];
  [key: string]: unknown;
};

// export abstract class IPaymentService {
//   abstract initializeTransaction<T>(input: {
//     email: string;
//     amount: number;
//     currency?: string;
//     reference?: string;
//     callback_url?: string;
//     metadata?: any;
//   }): Promise<HttpResponse<{ data: PaystackInitializeTransactionResData }>>;
//   abstract verifyTransactionByReference<T>(
//     reference: string,
//   ): Promise<HttpResponse<unknown>>;
//   abstract generatePaymentReference(prefix: string, suffix: string): string;
// updatePaymentByReference: (
//     input: PaystackVerifyTransactionResData,
//   ): Promise<unknown>;
// }
