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

export type PaystackCustomField = {
  display_name: string;
  variable_name: string;
  value: string | number;
};
export type PaystackMetadata = {
  custom_fields?: PaystackCustomField[];
  [key: string]: unknown;
};
