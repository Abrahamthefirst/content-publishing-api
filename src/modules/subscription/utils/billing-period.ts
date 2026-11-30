// Monthly billing on calendar months, anchored to the first paid day.
//
// Periods are computed in West Africa Time (UTC+1, no DST) so a user who pays
// at 00:30 on 1 March (WAT) renews on 1 April, not on the UTC date (28/29 Feb).
// Each period end is anchor + N months, never previous end + 1 month, so a
// 31 Jan anchor gives 28/29 Feb, 31 Mar, 30 Apr — no drift to the 28th.

export const BILLING_TZ_OFFSET_MINUTES = 60;
const OFFSET_MS = BILLING_TZ_OFFSET_MINUTES * 60_000;

export type BillingPeriod = { anchor: Date; start: Date; end: Date };

/** anchor + `months` calendar months in billing-local time, clamped to month end. */
export function addMonthsClamped(anchor: Date, months: number): Date {
  const local = new Date(anchor.getTime() + OFFSET_MS);
  const day = local.getUTCDate();

  const target = new Date(local);
  target.setUTCDate(1);
  target.setUTCMonth(target.getUTCMonth() + months);

  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));

  return new Date(target.getTime() - OFFSET_MS);
}

/** Whole calendar months from anchor to a period boundary produced by addMonthsClamped. */
export function monthsFromAnchor(anchor: Date, boundary: Date): number {
  const a = new Date(anchor.getTime() + OFFSET_MS);
  const b = new Date(boundary.getTime() + OFFSET_MS);
  return (
    (b.getUTCFullYear() - a.getUTCFullYear()) * 12 +
    (b.getUTCMonth() - a.getUTCMonth())
  );
}

/**
 * The period a payment at `paidAt` buys.
 * - First payment, or paying after the previous period lapsed: a fresh
 *   one-month period anchored at `paidAt`.
 * - Paying while still active (early renewal): the next period starts where
 *   the current one ends, on the original anchor.
 */
export function nextBillingPeriod(
  current: { billingAnchor: Date | null; endDate: Date | null },
  paidAt: Date,
): BillingPeriod {
  const { billingAnchor, endDate } = current;

  if (!billingAnchor || !endDate || endDate.getTime() <= paidAt.getTime()) {
    return { anchor: paidAt, start: paidAt, end: addMonthsClamped(paidAt, 1) };
  }

  const n = monthsFromAnchor(billingAnchor, endDate);
  return {
    anchor: billingAnchor,
    start: endDate,
    end: addMonthsClamped(billingAnchor, n + 1),
  };
}

/**
 * The subscription's dates with its latest paid period taken away, the
 * reverse of nextBillingPeriod (used when a payment is refunded).
 * - Paid time left after `now` (an early renewal was refunded): the period
 *   before the latest one becomes current again.
 * - Nothing left: access ends at `now`, or at the old endDate if that is
 *   already past (a late refund never extends access). `expired` is true.
 * Returns null for a subscription that was never paid.
 */
export function withoutLatestPeriod(
  current: { billingAnchor: Date | null; endDate: Date | null },
  now: Date,
): { start: Date; end: Date; expired: boolean } | null {
  const { billingAnchor, endDate } = current;
  if (!billingAnchor || !endDate) return null;

  const n = monthsFromAnchor(billingAnchor, endDate);
  const end = addMonthsClamped(billingAnchor, n - 1);

  if (end.getTime() > now.getTime()) {
    return {
      start: addMonthsClamped(billingAnchor, Math.max(n - 2, 0)),
      end,
      expired: false,
    };
  }

  return {
    start: end,
    end: endDate.getTime() < now.getTime() ? endDate : now,
    expired: true,
  };
}
