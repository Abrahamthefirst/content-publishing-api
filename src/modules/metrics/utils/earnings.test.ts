import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateEarningsKobo, summarizeArticleMetrics } from "./earnings";

test("pays ₦5 (500 kobo) per full 100 unique viewers", () => {
  assert.equal(calculateEarningsKobo(100), 500);
  assert.equal(calculateEarningsKobo(250), 1000);
  assert.equal(calculateEarningsKobo(1000), 5000);
});

test("leftover viewers under 100 earn nothing", () => {
  assert.equal(calculateEarningsKobo(0), 0);
  assert.equal(calculateEarningsKobo(99), 0);
  assert.equal(calculateEarningsKobo(199), 500);
});

test("summary floors per article, then sums", () => {
  const summary = summarizeArticleMetrics(
    [{ id: "a" }, { id: "b" }],
    new Map([
      ["a", 60],
      ["b", 60],
    ]),
  );
  assert.equal(summary.totalUniqueViewers, 120);
  assert.equal(summary.totalEarningsKobo, 0);
});

test("summary reports each article and treats missing ones as zero views", () => {
  const summary = summarizeArticleMetrics(
    [
      { id: "a", title: "A" },
      { id: "b", title: "B" },
    ],
    new Map([["a", 230]]),
  );
  assert.deepEqual(summary, {
    totalUniqueViewers: 230,
    totalEarningsKobo: 1000,
    articles: [
      { id: "a", title: "A", uniqueViewers: 230, earningsKobo: 1000 },
      { id: "b", title: "B", uniqueViewers: 0, earningsKobo: 0 },
    ],
  });
});
