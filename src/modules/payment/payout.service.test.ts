import { test } from "node:test";
import assert from "node:assert/strict";
import { BadRequestException, ServiceUnavailableException } from "@nestjs/common";
import { HttpNetworkError, HttpResponseError } from "@nestjs/http-client";
import { PayoutService, filterBanks } from "./payout.service";
import { USER_ROLE } from "../users/types/user.types";
import type { AuthJWT } from "../auth/types/jwt.types";

const user = { id: "user-1", email: "ada@example.com", account_type: USER_ROLE.AUTHOR } as AuthJWT;
const input = { bankCode: "058", accountNumber: "0123456789" };

const recipientRes = {
  data: {
    status: true,
    message: "ok",
    data: {
      recipient_code: "RCP_secret",
      details: { account_number: "0123456789", account_name: "ADA OBI", bank_code: "058", bank_name: "Guaranty Trust Bank" },
    },
  },
};

function setup(paystack: { createTransferRecipient: (...a: unknown[]) => Promise<unknown> }, existing: unknown = null) {
  const upserts: unknown[][] = [];
  const service = new PayoutService(
    paystack as never,
    {
      upsertForUser: async (userId: string, row: Record<string, unknown>) => {
        upserts.push([userId, row]);
        return row;
      },
      getByUserId: async () => existing,
    } as never,
  );
  return { service, upserts };
}

test("registers the account with Paystack and stores only the recipient code and display details", async () => {
  const { service, upserts } = setup({ createTransferRecipient: async () => recipientRes });
  const details = await service.updatePayoutDetails(user, input);

  assert.deepEqual(upserts, [
    [
      "user-1",
      {
        recipientCode: "RCP_secret",
        bankCode: "058",
        bankName: "Guaranty Trust Bank",
        accountName: "ADA OBI",
        accountNumberLast4: "6789",
      },
    ],
  ]);
  assert.deepEqual(details, { bankName: "Guaranty Trust Bank", accountName: "ADA OBI", accountNumber: "******6789" });
});

test("the response never includes the Paystack recipient code or full account number", async () => {
  const { service } = setup({ createTransferRecipient: async () => recipientRes });
  const body = JSON.stringify(await service.updatePayoutDetails(user, input));
  assert.equal(body.includes("RCP_"), false);
  assert.equal(body.includes("0123456789"), false);
});

test("an account Paystack rejects is a 400 without Paystack's message, and nothing is saved", async () => {
  const rejected = new HttpResponseError({
    method: "POST",
    url: "https://api.paystack.co/transferrecipient",
    status: 422,
    body: { message: "Cannot resolve account" },
  });
  const { service, upserts } = setup({ createTransferRecipient: async () => { throw rejected; } });

  await assert.rejects(service.updatePayoutDetails(user, input), (err: unknown) => {
    assert.ok(err instanceof BadRequestException);
    assert.equal(String(err.message).includes("Cannot resolve"), false);
    return true;
  });
  assert.deepEqual(upserts, []);
});

test("Paystack being unreachable is a 503 and nothing is saved", async () => {
  const down = new HttpNetworkError({ method: "POST", url: "https://api.paystack.co/transferrecipient", cause: new Error("ECONNRESET") });
  const { service, upserts } = setup({ createTransferRecipient: async () => { throw down; } });

  await assert.rejects(service.updatePayoutDetails(user, input), ServiceUnavailableException);
  assert.deepEqual(upserts, []);
});

test("getPayoutDetails masks the account number", async () => {
  const { service } = setup(
    { createTransferRecipient: async () => recipientRes },
    { recipientCode: "RCP_secret", bankName: "Kuda", accountName: null, accountNumberLast4: "4321" },
  );
  assert.deepEqual(await service.getPayoutDetails(user), { bankName: "Kuda", accountName: null, accountNumber: "******4321" });
});

test("getPayoutDetails is null when none are set", async () => {
  const { service } = setup({ createTransferRecipient: async () => recipientRes });
  assert.equal(await service.getPayoutDetails(user), null);
});

const bank = (name: string, code: string, extra: Record<string, unknown> = {}) => ({
  name, code, active: true, is_deleted: false, type: "nuban", ...extra,
});

function banksSetup(pages: unknown[][] | Error) {
  const calls: unknown[] = [];
  const service = new PayoutService(
    {
      listBanks: async (input: { next?: string }) => {
        calls.push(input);
        if (pages instanceof Error) throw pages;
        const i = input.next ? Number(input.next) : 0;
        return { data: { data: pages[i], meta: { next: i + 1 < pages.length ? String(i + 1) : null } } };
      },
    } as never,
    {} as never,
  );
  return { service, calls };
}

test("listBanks follows every page and returns only active bank accounts, sorted by name", async () => {
  const { service, calls } = banksSetup([
    [bank("Zenith Bank", "057"), bank("Old Bank", "001", { active: false })],
    [bank("Access Bank", "044"), bank("Gone Bank", "002", { is_deleted: true }), bank("MoMo", "MTN", { type: "mobile_money" })],
  ]);

  assert.deepEqual(await service.listBanks(), [
    { name: "Access Bank", code: "044" },
    { name: "Zenith Bank", code: "057" },
  ]);
  assert.equal(calls.length, 2);
});

test("listBanks only returns name and code", async () => {
  const { service } = banksSetup([[bank("Access Bank", "044", { id: 9, slug: "access-bank" })]]);
  assert.deepEqual(Object.keys((await service.listBanks())[0]).sort(), ["code", "name"]);
});

test("listBanks is cached for a day", async () => {
  const { service, calls } = banksSetup([[bank("Access Bank", "044")]]);
  const t0 = 1_000_000;
  await service.listBanks(t0);
  await service.listBanks(t0 + 60 * 60 * 1000);
  assert.equal(calls.length, 1);
  await service.listBanks(t0 + 25 * 60 * 60 * 1000);
  assert.equal(calls.length, 2);
});

test("listBanks serves the stale list when Paystack fails after a successful load", async () => {
  let fail = false;
  const service = new PayoutService(
    {
      listBanks: async () => {
        if (fail) throw new Error("down");
        return { data: { data: [bank("Access Bank", "044")], meta: { next: null } } };
      },
    } as never,
    {} as never,
  );
  await service.listBanks(0);
  fail = true;
  assert.deepEqual(await service.listBanks(2 * 24 * 60 * 60 * 1000), [{ name: "Access Bank", code: "044" }]);
});

test("listBanks is a 503 when Paystack fails and nothing is cached", async () => {
  const { service } = banksSetup(new Error("down"));
  await assert.rejects(service.listBanks(), ServiceUnavailableException);
});

const someBanks = [
  { name: "Access Bank", code: "044" },
  { name: "First Bank of Nigeria", code: "011" },
  { name: "Zenith Bank", code: "057" },
];

test("filterBanks matches part of the name, ignoring case and extra spaces", () => {
  assert.deepEqual(filterBanks(someBanks, "  FIRST   bank "), [{ name: "First Bank of Nigeria", code: "011" }]);
  assert.deepEqual(filterBanks(someBanks, "bank").length, 3);
});

test("filterBanks ignores accents", () => {
  assert.deepEqual(filterBanks([{ name: "Banque Générale", code: "1" }], "generale"), [{ name: "Banque Générale", code: "1" }]);
});

test("filterBanks returns every bank for a blank or missing search", () => {
  assert.equal(filterBanks(someBanks, "").length, 3);
  assert.equal(filterBanks(someBanks, "   ").length, 3);
  assert.equal(filterBanks(someBanks).length, 3);
});

test("filterBanks returns nothing when no name matches", () => {
  assert.deepEqual(filterBanks(someBanks, "kuda"), []);
});

test("searchBanks filters the (cached) bank list", async () => {
  const { service } = banksSetup([[bank("Access Bank", "044"), bank("Zenith Bank", "057")]]);
  assert.deepEqual(await service.searchBanks("zen"), [{ name: "Zenith Bank", code: "057" }]);
});
