import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addMonthsClamped,
  monthsFromAnchor,
  nextBillingPeriod,
  withoutLatestPeriod,
} from "./billing-period";

// Helper: a WAT (UTC+1) wall-clock time as a Date.
const wat = (iso: string) => new Date(`${iso}+01:00`);

test("adds a calendar month, keeping day and time", () => {
  assert.deepEqual(
    addMonthsClamped(wat("2026-01-15T10:00:00"), 1),
    wat("2026-02-15T10:00:00"),
  );
});

test("clamps to month end and returns to the anchor day afterwards", () => {
  const anchor = wat("2026-01-31T09:00:00");
  assert.deepEqual(addMonthsClamped(anchor, 1), wat("2026-02-28T09:00:00"));
  assert.deepEqual(addMonthsClamped(anchor, 2), wat("2026-03-31T09:00:00"));
  assert.deepEqual(addMonthsClamped(anchor, 3), wat("2026-04-30T09:00:00"));
});

test("handles leap years", () => {
  assert.deepEqual(
    addMonthsClamped(wat("2028-01-31T09:00:00"), 1),
    wat("2028-02-29T09:00:00"),
  );
});

test("crosses year boundaries", () => {
  assert.deepEqual(
    addMonthsClamped(wat("2026-12-15T09:00:00"), 1),
    wat("2027-01-15T09:00:00"),
  );
});

test("uses the WAT calendar date, not the UTC one", () => {
  // 00:30 WAT on 1 Mar is still 28 Feb in UTC; renewal must be 1 Apr WAT.
  assert.deepEqual(
    addMonthsClamped(wat("2026-03-01T00:30:00"), 1),
    wat("2026-04-01T00:30:00"),
  );
});

test("monthsFromAnchor inverts addMonthsClamped", () => {
  const anchor = wat("2026-01-31T09:00:00");
  for (let n = 0; n <= 14; n++) {
    assert.equal(monthsFromAnchor(anchor, addMonthsClamped(anchor, n)), n);
  }
});

test("first payment starts a one-month period anchored at payment time", () => {
  const paidAt = wat("2026-01-31T09:00:00");
  assert.deepEqual(
    nextBillingPeriod({ billingAnchor: null, endDate: null }, paidAt),
    { anchor: paidAt, start: paidAt, end: wat("2026-02-28T09:00:00") },
  );
});

test("early renewal extends from the current end on the original anchor", () => {
  const anchor = wat("2026-01-31T09:00:00");
  const period = nextBillingPeriod(
    { billingAnchor: anchor, endDate: wat("2026-02-28T09:00:00") },
    wat("2026-02-27T12:00:00"),
  );
  assert.deepEqual(period, {
    anchor,
    start: wat("2026-02-28T09:00:00"),
    end: wat("2026-03-31T09:00:00"),
  });
});

test("paying after the period lapsed re-anchors at payment time", () => {
  const paidAt = wat("2026-05-10T08:00:00");
  const period = nextBillingPeriod(
    {
      billingAnchor: wat("2026-01-31T09:00:00"),
      endDate: wat("2026-02-28T09:00:00"),
    },
    paidAt,
  );
  assert.deepEqual(period, {
    anchor: paidAt,
    start: paidAt,
    end: wat("2026-06-10T08:00:00"),
  });
});

test("paying exactly at period end counts as lapsed", () => {
  const end = wat("2026-02-28T09:00:00");
  const period = nextBillingPeriod(
    { billingAnchor: wat("2026-01-31T09:00:00"), endDate: end },
    end,
  );
  assert.deepEqual(period.anchor, end);
});

// --- withoutLatestPeriod (refunds) ---

test("refunding an early renewal makes the previous period current again", () => {
  const anchor = wat("2026-01-31T09:00:00");
  // Paid three periods: ends 30 Apr. Refunded on 15 Feb, inside period 2.
  const result = withoutLatestPeriod(
    { billingAnchor: anchor, endDate: wat("2026-04-30T09:00:00") },
    wat("2026-02-15T10:00:00"),
  );
  assert.deepEqual(result, {
    start: wat("2026-02-28T09:00:00"),
    end: wat("2026-03-31T09:00:00"),
    expired: false,
  });
});

test("refunding the only paid period ends access now", () => {
  const anchor = wat("2026-01-15T09:00:00");
  const now = wat("2026-01-20T10:00:00");
  const result = withoutLatestPeriod(
    { billingAnchor: anchor, endDate: wat("2026-02-15T09:00:00") },
    now,
  );
  assert.deepEqual(result, { start: anchor, end: now, expired: true });
});

test("a refund after the subscription lapsed never extends access", () => {
  const endDate = wat("2026-02-15T09:00:00");
  const result = withoutLatestPeriod(
    { billingAnchor: wat("2026-01-15T09:00:00"), endDate },
    wat("2026-03-10T10:00:00"),
  );
  assert.equal(result?.expired, true);
  assert.deepEqual(result?.end, endDate);
});

test("a never-paid subscription has no period to remove", () => {
  assert.equal(withoutLatestPeriod({ billingAnchor: null, endDate: null }, new Date()), null);
});
