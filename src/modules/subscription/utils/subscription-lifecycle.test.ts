import { test } from "node:test";
import assert from "node:assert/strict";
import {
  compareTiers,
  decideSubscribeAction,
  isCurrent,
} from "./subscription-lifecycle";

const NOW = new Date("2026-11-06T12:00:00Z");
const FUTURE = new Date("2026-12-06T12:00:00Z");
const PAST = new Date("2026-10-06T12:00:00Z");

const sub = (over: Partial<Parameters<typeof isCurrent>[0]> = {}) => ({
  id: "sub-1",
  tier: "PRO" as const,
  status: "ACTIVE" as const,
  endDate: FUTURE,
  ...over,
});

test("tiers rank by price: STARTER < PRO < ELITE", () => {
  assert.ok(compareTiers("STARTER", "PRO") < 0);
  assert.ok(compareTiers("ELITE", "PRO") > 0);
  assert.equal(compareTiers("PRO", "PRO"), 0);
});

test("isCurrent needs ACTIVE and a future endDate", () => {
  assert.equal(isCurrent(sub(), NOW), true);
  assert.equal(isCurrent(sub({ endDate: PAST }), NOW), false);
  assert.equal(isCurrent(sub({ endDate: NOW }), NOW), false); // end is exclusive
  assert.equal(isCurrent(sub({ endDate: null }), NOW), false);
  assert.equal(isCurrent(sub({ status: "PENDING" }), NOW), false);
});

test("no subscription → create", () => {
  assert.deepEqual(decideSubscribeAction(null, "PRO", NOW), { action: "create" });
});

test("lapsed subscription → create a new row (any tier, incl. downgrade)", () => {
  assert.deepEqual(
    decideSubscribeAction(sub({ endDate: PAST }), "STARTER", NOW),
    { action: "create" },
  );
});

test("never-paid PENDING subscription → create", () => {
  assert.deepEqual(
    decideSubscribeAction(sub({ status: "PENDING", endDate: null }), "PRO", NOW),
    { action: "create" },
  );
});

test("same tier while current → renew that subscription", () => {
  assert.deepEqual(decideSubscribeAction(sub(), "PRO", NOW), {
    action: "renew",
    subscriptionId: "sub-1",
  });
});

test("cancelled-but-current subscription can still be renewed", () => {
  // cancelledAt doesn't change status, so it's still ACTIVE until endDate.
  assert.deepEqual(decideSubscribeAction(sub(), "PRO", NOW).action, "renew");
});

test("downgrade while current → rejected until endDate", () => {
  assert.deepEqual(decideSubscribeAction(sub(), "STARTER", NOW), {
    action: "reject",
    reason: "DOWNGRADE_WHILE_ACTIVE",
    currentTier: "PRO",
    endDate: FUTURE,
  });
});

test("upgrade while current → rejected (policy not decided yet)", () => {
  assert.equal(
    (decideSubscribeAction(sub(), "ELITE", NOW) as { reason: string }).reason,
    "UPGRADE_WHILE_ACTIVE",
  );
});
