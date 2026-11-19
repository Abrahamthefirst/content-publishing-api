import { test } from "node:test";
import assert from "node:assert/strict";
import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { MetricsService } from "./metrics.service";
import { USER_ROLE } from "../users/types/user.types";
import type { AuthJWT } from "../auth/types/jwt.types";

const OWNER = "owner-id";
const ARTICLE = "article-id";
const user = (id: string, account_type: USER_ROLE) =>
  ({ id, email: "x@example.com", account_type }) as AuthJWT;

function setup(article: { status: string; authorId: string } | null) {
  const recorded: [string, string][] = [];
  const service = new MetricsService(
    {
      getById: async () => article,
      getByAuthorId: async () => [
        { id: ARTICLE, title: "T", status: "PUBLISHED", content: "secret" },
      ],
    } as never,
    {
      recordView: async (a: string, d: string) => void recorded.push([a, d]),
      countUniqueViewers: async () => 250,
      countUniqueViewersByArticle: async () => new Map([[ARTICLE, 250]]),
    } as never,
  );
  return { service, recorded };
}

const published = { status: "PUBLISHED", authorId: OWNER };

test("records views of published articles", async () => {
  const { service, recorded } = setup(published);
  await service.recordView(ARTICLE, "device");
  assert.deepEqual(recorded, [[ARTICLE, "device"]]);
});

for (const [name, article] of [
  ["missing", null],
  ["unpublished", { status: "DRAFTED", authorId: OWNER }],
] as const) {
  test(`rejects views of a ${name} article without recording`, async () => {
    const { service, recorded } = setup(article);
    await assert.rejects(service.recordView(ARTICLE, "device"), NotFoundException);
    assert.deepEqual(recorded, []);
  });
}

test("the author sees their article's viewers and earnings", async () => {
  const { service } = setup(published);
  assert.deepEqual(
    await service.getArticleMetrics(user(OWNER, USER_ROLE.AUTHOR), ARTICLE),
    { articleId: ARTICLE, uniqueViewers: 250, earningsKobo: 1000 },
  );
});

test("an admin can read any article's and author's metrics", async () => {
  const { service } = setup(published);
  const admin = user("admin-id", USER_ROLE.ADMIN);
  assert.equal((await service.getArticleMetrics(admin, ARTICLE)).earningsKobo, 1000);
  assert.equal((await service.getAuthorMetrics(admin, OWNER)).totalEarningsKobo, 1000);
});

test("another author is forbidden", async () => {
  const { service } = setup(published);
  const other = user("other-id", USER_ROLE.AUTHOR);
  await assert.rejects(service.getArticleMetrics(other, ARTICLE), ForbiddenException);
  await assert.rejects(service.getAuthorMetrics(other, OWNER), ForbiddenException);
});

test("a regular user is forbidden, even for their own id", async () => {
  const { service } = setup(published);
  const reader = user(OWNER, USER_ROLE.USER);
  await assert.rejects(service.getArticleMetrics(reader, ARTICLE), ForbiddenException);
  await assert.rejects(service.getAuthorMetrics(reader, OWNER), ForbiddenException);
});

test("author metrics expose only id, title, status and the numbers", async () => {
  const { service } = setup(published);
  const result = await service.getAuthorMetrics(user(OWNER, USER_ROLE.AUTHOR), OWNER);
  assert.deepEqual(result.articles, [
    { id: ARTICLE, title: "T", status: "PUBLISHED", uniqueViewers: 250, earningsKobo: 1000 },
  ]);
});

test("metrics for a missing article are 404", async () => {
  const { service } = setup(null);
  await assert.rejects(
    service.getArticleMetrics(user(OWNER, USER_ROLE.ADMIN), ARTICLE),
    NotFoundException,
  );
});
