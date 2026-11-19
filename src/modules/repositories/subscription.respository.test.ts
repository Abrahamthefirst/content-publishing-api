import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SubscriptionRepository,
  type SubscriptionFilter,
} from "./subscription.respository";

// Fake accessor: s.<field>.<op>(value) returns a plain record of the call.
const fakeAccessor = new Proxy(
  {},
  {
    get: (_, field: string) =>
      new Proxy(
        {},
        {
          get:
            (_, op: string) =>
            (...args: unknown[]) =>
              args.length ? { field, op, value: args[0] } : { field, op },
        },
      ),
  },
);

// Fake collection: records every .where() call. Object filters are kept as-is;
// callback filters are run against the fake accessor.
function fakeCollection(calls: unknown[] = []) {
  const collection = {
    calls,
    where(arg: unknown) {
      calls.push(
        typeof arg === "function"
          ? structuredClone(arg(fakeAccessor)) // strips OrExpr's class prototype
          : arg,
      );
      return collection;
    },
  };
  return collection;
}

const USER = "01a1a316-697c-756f-9772-c5b4a07d4f4d";
const NOW = new Date("2026-11-06T12:00:00Z");

function whereCalls(filter: SubscriptionFilter) {
  const collection = fakeCollection();
  const repo = new SubscriptionRepository({
    entities: { subscriptions: collection },
  } as never);
  repo.buildSubscriptionFilter({ now: NOW, ...filter });
  return collection.calls;
}

test("empty filter adds no conditions (all users)", () => {
  assert.deepEqual(whereCalls({}), []);
});

test("userId scopes to that user", () => {
  assert.deepEqual(whereCalls({ userId: USER }), [{ userId: USER }]);
});

test("filters without userId apply only those filters", () => {
  assert.deepEqual(whereCalls({ status: "ACTIVE", tier: "ELITE" }), [
    { status: "ACTIVE" },
    { tier: "ELITE" },
  ]);
});

test("date range uses createdAt >= from and < to", () => {
  const from = new Date("2026-01-01T00:00:00Z");
  const to = new Date("2026-02-01T00:00:00Z");
  assert.deepEqual(whereCalls({ userId: USER, from, to }), [
    { userId: USER },
    { field: "createdAt", op: "gte", value: from },
    { field: "createdAt", op: "lt", value: to },
  ]);
});

test("active=true requires ACTIVE status and an endDate after now", () => {
  assert.deepEqual(whereCalls({ active: true }), [
    { status: "ACTIVE" },
    { field: "endDate", op: "gt", value: NOW },
  ]);
});

test("active=false matches non-ACTIVE, missing endDate, or lapsed endDate", () => {
  assert.deepEqual(whereCalls({ active: false }), [
    {
      kind: "or",
      exprs: [
        { field: "status", op: "neq", value: "ACTIVE" },
        { field: "endDate", op: "isNull" },
        { field: "endDate", op: "lte", value: NOW },
      ],
    },
  ]);
});
