import { test } from "node:test";
import assert from "node:assert/strict";
import { PaymentService, transactionReferenceOf } from "./payment.service";

const REF = "SUB_REF_abc_user-1";

/** In-memory payments row plus the repositories applyVerifiedCharge touches. */
function setup(row = { reference: REF, amount: 500000, currency: "NGN", status: "pending", subscriptionId: "sub-1" }) {
  const stored: Record<string, unknown> = { ...row, gatewayFees: null, channel: null, paidAt: null };
  const periods: string[] = [];
  const tx = {
    orm: { public: { payments: { where: () => ({ first: async () => ({ ...stored }) }) } } },
  };
  const service = new PaymentService(
    {} as never,
    {
      markSuccessIfNotAlready: async (_tx: unknown, reference: string, input: Record<string, unknown>) => {
        if (reference !== stored.reference || stored.status === "success") return null;
        Object.assign(stored, input, { status: "success" });
        return { ...stored };
      },
    } as never,
    { applyPaidPeriod: async (_tx: unknown, id: string) => void periods.push(id) } as never,
    {} as never,
  );
  return { service, tx: tx as never, stored, periods };
}

const verified = (extra: Record<string, unknown> = {}) => ({
  reference: REF,
  status: "success" as const,
  amount: 500000,
  currency: "NGN",
  paid_at: "2026-11-27T10:00:00.000Z",
  channel: "card",
  fees: 7500,
  ...extra,
});

test("a successful charge saves Paystack's fees with the payment", async () => {
  const { service, tx, stored, periods } = setup();
  assert.equal(await service.applyVerifiedCharge(tx, verified()), "APPLIED");

  assert.equal(stored.status, "success");
  assert.equal(stored.gatewayFees, 7500);
  assert.equal(stored.channel, "card");
  assert.deepEqual(stored.paidAt, new Date("2026-11-27T10:00:00.000Z"));
  assert.deepEqual(periods, ["sub-1"]);
});

test("fees are stored as null when Paystack reports none", async () => {
  const { service, tx, stored } = setup();
  await service.applyVerifiedCharge(tx, verified({ fees: null }));
  assert.equal(stored.gatewayFees, null);
});

test("a repeated webhook doesn't overwrite the fees already saved", async () => {
  const { service, tx, stored, periods } = setup();
  await service.applyVerifiedCharge(tx, verified());
  assert.equal(await service.applyVerifiedCharge(tx, verified({ fees: 9999 })), "ALREADY_PROCESSED");
  assert.equal(stored.gatewayFees, 7500);
  assert.equal(periods.length, 1);
});

test("a charge that didn't succeed saves nothing", async () => {
  const { service, tx, stored } = setup();
  assert.equal(await service.applyVerifiedCharge(tx, verified({ status: "failed" })), "NOT_SUCCESSFUL");
  assert.equal(stored.status, "pending");
  assert.equal(stored.gatewayFees, null);
});

test("an amount lower than the payment saves nothing", async () => {
  const { service, tx, stored } = setup();
  assert.equal(await service.applyVerifiedCharge(tx, verified({ amount: 100 })), "AMOUNT_MISMATCH");
  assert.equal(stored.gatewayFees, null);
});

import { NotFoundException } from "@nestjs/common";
import { USER_ROLE } from "../users/types/user.types";
import type { AuthJWT } from "../auth/types/jwt.types";

const owner = { id: "user-1", email: "a@example.com", account_type: USER_ROLE.USER } as AuthJWT;
const stranger = { id: "user-2", email: "b@example.com", account_type: USER_ROLE.USER } as AuthJWT;
const admin = { id: "admin-1", email: "c@example.com", account_type: USER_ROLE.ADMIN } as AuthJWT;

const paymentRow = {
  id: "pay-1",
  userId: "user-1",
  subscriptionId: "sub-1",
  reference: REF,
  authorization_url: "https://checkout.paystack.com/abc",
  access_code: "abc",
  amount: 500000,
  currency: "NGN",
  purpose: "subscription",
  status: "success",
  channel: "card",
  paidAt: new Date("2026-11-27T10:00:00.000Z"),
  createdAt: new Date("2026-11-27T09:59:00.000Z"),
  updatedAt: new Date("2026-11-27T10:00:00.000Z"),
  gatewayFees: 7500,
};

function lookupSetup(row: typeof paymentRow | null) {
  return new PaymentService(
    {} as never,
    { getPaymentByReference: async (ref: string) => (row && row.reference === ref ? row : null) } as never,
    {} as never,
    {} as never,
  );
}

test("a user gets their own payment, without gateway fees", async () => {
  const payment = await lookupSetup(paymentRow).getPaymentForUser(owner, REF);
  assert.equal(payment.reference, REF);
  assert.equal(payment.amount, 500000);
  assert.equal(payment.status, "success");
  assert.equal("gatewayFees" in payment, false);
  assert.equal(payment.userId, "user-1");
  assert.equal(payment.purpose, "subscription");
});

test("an admin gets any payment, with gateway fees", async () => {
  const payment = await lookupSetup(paymentRow).getPaymentForUser(admin, REF);
  assert.equal(payment.gatewayFees, 7500);
});

test("someone else's payment is a 404, the same as a missing one", async () => {
  await assert.rejects(lookupSetup(paymentRow).getPaymentForUser(stranger, REF), NotFoundException);
  await assert.rejects(lookupSetup(null).getPaymentForUser(owner, REF), NotFoundException);
});

function filterSetup(row: typeof paymentRow | null) {
  const calls: unknown[] = [];
  const service = new PaymentService(
    {} as never,
    {
      findPayment: async (filter: unknown) => {
        calls.push(filter);
        return row;
      },
    } as never,
    {} as never,
    {} as never,
  );
  return { service, calls };
}

test("findPaymentForUser always scopes the filter to the given userId", async () => {
  const { service, calls } = filterSetup(paymentRow);
  const payment = await service.findPaymentForUser(owner.id, { status: "success" });
  assert.deepEqual(calls, [{ status: "success", userId: owner.id }]);
  assert.equal(payment.reference, REF);
  assert.equal("gatewayFees" in payment, false);
});

test("findPaymentForUser passes a createdAt range through", async () => {
  const { service, calls } = filterSetup(paymentRow);
  const createdAt = { from: new Date("2026-11-01T00:00:00.000Z"), to: new Date("2026-12-01T00:00:00.000Z") };
  await service.findPaymentForUser(owner.id, { createdAt });
  assert.deepEqual(calls, [{ createdAt, userId: owner.id }]);
});

test("findPaymentForUser with no match is a 404", async () => {
  await assert.rejects(filterSetup(null).service.findPaymentForUser(owner.id, { reference: "nope" }), NotFoundException);
});

// --- refunds and event routing ---

/** In-memory payment row plus the repository calls applyVerifiedRefund makes. */
function refundSetup(status = "success", subscriptionId: string | null = "sub-1") {
  const stored: Record<string, unknown> = { reference: REF, status, subscriptionId };
  const revoked: string[] = [];
  const tx = {
    orm: { public: { payments: { where: () => ({ first: async () => ({ ...stored }) }) } } },
  };
  const service = new PaymentService(
    {} as never,
    {
      markReversedIfNotAlready: async (_tx: unknown, reference: string) => {
        if (reference !== stored.reference || stored.status === "reversed") return null;
        stored.status = "reversed";
        return { ...stored };
      },
    } as never,
    { revokeLatestPeriod: async (_tx: unknown, id: string) => void revoked.push(id) } as never,
    {} as never,
  );
  return { service, tx: tx as never, stored, revoked };
}

const NOW = new Date("2026-11-30T12:00:00.000Z");

test("a full refund reverses the payment and removes its period", async () => {
  const { service, tx, stored, revoked } = refundSetup();
  assert.equal(await service.applyVerifiedRefund(tx, { reference: REF, status: "reversed" }, NOW), "APPLIED");
  assert.equal(stored.status, "reversed");
  assert.deepEqual(revoked, ["sub-1"]);
});

test("a repeated refund webhook removes only one period", async () => {
  const { service, tx, revoked } = refundSetup();
  await service.applyVerifiedRefund(tx, { reference: REF, status: "reversed" }, NOW);
  assert.equal(
    await service.applyVerifiedRefund(tx, { reference: REF, status: "reversed" }, NOW),
    "ALREADY_PROCESSED",
  );
  assert.equal(revoked.length, 1);
});

test("a transaction Paystack doesn't report as reversed changes nothing", async () => {
  const { service, tx, stored, revoked } = refundSetup();
  assert.equal(await service.applyVerifiedRefund(tx, { reference: REF, status: "success" }, NOW), "NOT_REVERSED");
  assert.equal(stored.status, "success");
  assert.equal(revoked.length, 0);
});

test("refunding a payment whose charge was never applied removes no period", async () => {
  const { service, tx, stored, revoked } = refundSetup("pending");
  assert.equal(await service.applyVerifiedRefund(tx, { reference: REF, status: "reversed" }, NOW), "APPLIED");
  assert.equal(stored.status, "reversed");
  assert.equal(revoked.length, 0);
});

test("the transaction reference is read from charge and refund event shapes", () => {
  assert.equal(transactionReferenceOf({ event: "charge.success", data: { reference: "T1" } }), "T1");
  assert.equal(
    transactionReferenceOf({ event: "refund.processed", data: { transaction_reference: "T2", reference: "RF" } }),
    "T2",
  );
  assert.equal(
    transactionReferenceOf({ event: "refund.processed", data: { transaction: { reference: "T3" } } }),
    "T3",
  );
  assert.equal(transactionReferenceOf({ event: "refund.processed", data: {} }), null);
});

test("events that don't change data are acknowledged without calling Paystack", async () => {
  // The gateway is empty, so any verify call would throw.
  const service = new PaymentService({} as never, {} as never, {} as never, {} as never);
  for (const name of ["refund.pending", "refund.failed", "charge.dispute.create", "transfer.success"]) {
    assert.equal(await service.handlePaystackEvent({ event: name, data: { reference: "T1" } }), "LOGGED");
  }
  assert.equal(await service.handlePaystackEvent({ event: "invoice.create", data: {} }), "IGNORED_EVENT");
  assert.equal(await service.handlePaystackEvent({ event: "charge.success", data: {} }), "IGNORED_EVENT");
});
