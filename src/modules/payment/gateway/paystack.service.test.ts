import { test } from "node:test";
import assert from "node:assert/strict";
import { PaystackService } from "./paystack.service";

function setup() {
  const calls: { url: string; options: { json: Record<string, unknown> } }[] = [];
  const http = {
    post: async (url: string, options: { json: Record<string, unknown> }) => {
      calls.push({ url, options });
      return {};
    },
  };
  return { service: new PaystackService(http as never), calls };
}

const base = {
  business_name: "Ada's Desk",
  settlement_bank: "044",
  account_number: "0193274682",
  percentage_charge: 18.2,
};

test("createSubaccount posts the subaccount fields to /subaccount", async () => {
  const { service, calls } = setup();
  await service.createSubaccount({ ...base, primary_contact_email: "ada@example.com" });

  assert.equal(calls[0].url, "https://api.paystack.co/subaccount");
  assert.deepEqual(calls[0].options.json, { ...base, primary_contact_email: "ada@example.com" });
});

test("createSubaccount sends metadata as a JSON string", async () => {
  const { service, calls } = setup();
  const metadata = { custom_fields: [{ display_name: "Author", variable_name: "author_id", value: "u-1" }] };
  await service.createSubaccount({ ...base, metadata });

  assert.equal(calls[0].options.json.metadata, JSON.stringify(metadata));
});

test("createSubaccount leaves metadata out when none is given", async () => {
  const { service, calls } = setup();
  await service.createSubaccount(base);

  assert.equal("metadata" in calls[0].options.json, false);
});

test("initializeTransaction passes split fields through to Paystack", async () => {
  const { service, calls } = setup();
  await service.initializeTransaction({
    email: "reader@example.com",
    amount: 500000,
    subaccount: "ACCT_abc123",
    transaction_charge: 50000,
    bearer: "subaccount",
  });

  assert.equal(calls[0].url, "https://api.paystack.co/transaction/initialize");
  assert.equal(calls[0].options.json.subaccount, "ACCT_abc123");
  assert.equal(calls[0].options.json.transaction_charge, 50000);
  assert.equal(calls[0].options.json.bearer, "subaccount");
});

test("createTransferRecipient defaults to a Nigerian bank account in NGN", async () => {
  const { service, calls } = setup();
  await service.createTransferRecipient({ name: "Ada Obi", account_number: "0001234567", bank_code: "058" });

  assert.equal(calls[0].url, "https://api.paystack.co/transferrecipient");
  assert.deepEqual(calls[0].options.json, {
    type: "nuban",
    currency: "NGN",
    name: "Ada Obi",
    account_number: "0001234567",
    bank_code: "058",
  });
});

test("initiateTransfer always pays from the Paystack balance", async () => {
  const { service, calls } = setup();
  await service.initiateTransfer({
    amount: 250000,
    recipient: "RCP_xyz",
    reference: "payout_0123456789abcdef",
    reason: "November earnings",
  });

  assert.equal(calls[0].url, "https://api.paystack.co/transfer");
  assert.deepEqual(calls[0].options.json, {
    source: "balance",
    amount: 250000,
    recipient: "RCP_xyz",
    reference: "payout_0123456789abcdef",
    reason: "November earnings",
  });
});
