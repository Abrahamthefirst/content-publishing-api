// Payout rule: ₦5 per full 100 unique viewers of an article. Leftover viewers
// under 100 earn nothing. Amounts are kobo, like every other amount in the app.
export const VIEWERS_PER_PAYOUT = 100;
export const PAYOUT_KOBO = 500;

export function calculateEarningsKobo(uniqueViewers: number): number {
  return Math.floor(uniqueViewers / VIEWERS_PER_PAYOUT) * PAYOUT_KOBO;
}

export type ArticleMetrics<T> = T & {
  uniqueViewers: number;
  earningsKobo: number;
};

/**
 * Per-article metrics plus totals. Earnings are floored per article and then
 * summed: 60 viewers on each of two articles earns nothing, not ₦5.
 */
export function summarizeArticleMetrics<T extends { id: string }>(
  articles: readonly T[],
  viewersByArticleId: ReadonlyMap<string, number>,
) {
  const perArticle: ArticleMetrics<T>[] = articles.map((article) => {
    const uniqueViewers = viewersByArticleId.get(article.id) ?? 0;
    return {
      ...article,
      uniqueViewers,
      earningsKobo: calculateEarningsKobo(uniqueViewers),
    };
  });

  return {
    totalUniqueViewers: perArticle.reduce((sum, a) => sum + a.uniqueViewers, 0),
    totalEarningsKobo: perArticle.reduce((sum, a) => sum + a.earningsKobo, 0),
    articles: perArticle,
  };
}
