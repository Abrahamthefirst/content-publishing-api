import { test } from "node:test";
import assert from "node:assert/strict";
import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { ArticleService } from "./article.service";
import { USER_ROLE } from "../users/types/user.types";
import type { AuthJWT } from "../auth/types/jwt.types";

const OWNER = "owner-id";
const ARTICLE = "article-id";
const user = (id: string, account_type: USER_ROLE) =>
  ({ id, email: "x@example.com", account_type }) as AuthJWT;

function setup(article = { id: ARTICLE, status: "PENDING_REVIEW", authorId: OWNER }) {
  const writes: unknown[][] = [];
  const service = new ArticleService(
    {
      getById: async () => article,
      updateStatusWithEvent: async (...args: unknown[]) => {
        writes.push(args);
        return { ...article, status: args[1] };
      },
    } as never,
    { assertArticleTransition: () => "REJECTED" } as never,
    {} as never,
    {} as never,
    { articleReviewed: async () => {} } as never,
  );
  return { service, writes };
}

test("saves the new status and the event with its reason together", async () => {
  const { service, writes } = setup();
  const updated = await service.updateStatus(user("admin-id", USER_ROLE.ADMIN), {
    articleId: ARTICLE,
    event: "REJECT_ARTICLE",
    reason: "Needs a stronger source.",
  });

  assert.equal(updated.status, "REJECTED");
  assert.deepEqual(writes, [
    [
      ARTICLE,
      "REJECTED",
      { actorId: "admin-id", event: "REJECT_ARTICLE", reason: "Needs a stronger source." },
    ],
  ]);
});

test("writes nothing when the caller may not update the article", async () => {
  const { service, writes } = setup({ id: ARTICLE, status: "DRAFTED", authorId: OWNER });
  await assert.rejects(
    service.updateStatus(user("someone-else", USER_ROLE.AUTHOR), {
      articleId: ARTICLE,
      event: "SUBMIT_ARTICLE",
      reason: "Ready for review.",
    }),
    ForbiddenException,
  );
  assert.deepEqual(writes, []);
});

function readSetup(article: { id: string; status: string; authorId: string } | null) {
  return new ArticleService(
    { getById: async () => article } as never,
    {} as never,
    {} as never,
    {} as never,
    { articleReviewed: async () => {} } as never,
  );
}

for (const [who, viewer] of [
  ["a reader", user("reader", USER_ROLE.USER)],
  ["another author", user("someone-else", USER_ROLE.AUTHOR)],
] as const) {
  test(`${who} can read a published article`, async () => {
    const article = { id: ARTICLE, status: "PUBLISHED", authorId: OWNER };
    assert.equal(await readSetup(article).getReadableById(viewer, ARTICLE), article);
  });

  test(`${who} gets not-found for an unpublished article`, async () => {
    const service = readSetup({ id: ARTICLE, status: "DRAFTED", authorId: OWNER });
    await assert.rejects(service.getReadableById(viewer, ARTICLE), NotFoundException);
  });
}

test("the author can read their own draft", async () => {
  const article = { id: ARTICLE, status: "DRAFTED", authorId: OWNER };
  assert.equal(
    await readSetup(article).getReadableById(user(OWNER, USER_ROLE.AUTHOR), ARTICLE),
    article,
  );
});

test("an admin can read any article", async () => {
  const article = { id: ARTICLE, status: "PENDING_REVIEW", authorId: OWNER };
  assert.equal(
    await readSetup(article).getReadableById(user("admin", USER_ROLE.ADMIN), ARTICLE),
    article,
  );
});

test("a missing article is not-found", async () => {
  await assert.rejects(
    readSetup(null).getReadableById(user("admin", USER_ROLE.ADMIN), ARTICLE),
    NotFoundException,
  );
});

function savedSetup(opts: {
  article?: { id: string; status: string; authorId: string } | null;
  removed?: { id: string } | null;
  rows?: { article: { status: string; authorId: string } | null }[];
}) {
  const saves: string[][] = [];
  const service = new ArticleService(
    { getById: async () => opts.article ?? null } as never,
    {} as never,
    {
      save: async (userId: string, articleId: string) => {
        saves.push([userId, articleId]);
        return { userId, articleId };
      },
      remove: async () => opts.removed ?? null,
      listByUserId: async () => opts.rows ?? [],
    } as never,
    {} as never,
    { articleReviewed: async () => {} } as never,
  );
  return { service, saves };
}

const reader = user("reader-id", USER_ROLE.USER);

test("saves a published article for the user", async () => {
  const { service, saves } = savedSetup({
    article: { id: ARTICLE, status: "PUBLISHED", authorId: OWNER },
  });
  await service.save(reader, ARTICLE);
  assert.deepEqual(saves, [["reader-id", ARTICLE]]);
});

test("refuses to save an article the user cannot read, and writes nothing", async () => {
  const { service, saves } = savedSetup({
    article: { id: ARTICLE, status: "DRAFTED", authorId: OWNER },
  });
  await assert.rejects(service.save(reader, ARTICLE), NotFoundException);
  assert.deepEqual(saves, []);
});

test("unsaving an article the user never saved is a 404", async () => {
  const { service } = savedSetup({ removed: null });
  await assert.rejects(service.unsave(reader, ARTICLE), NotFoundException);
});

test("saved list leaves out articles the user can no longer read", async () => {
  const published = { article: { status: "PUBLISHED", authorId: OWNER } };
  const ownDraft = { article: { status: "DRAFTED", authorId: "reader-id" } };
  const othersArchived = { article: { status: "ARCHIVED", authorId: OWNER } };
  const { service } = savedSetup({
    rows: [published, ownDraft, othersArchived, { article: null }],
  });
  assert.deepEqual(await service.getSaved(reader), [published, ownDraft]);
});

const LIVE_PARENT = { id: "parent-id", articleId: ARTICLE, userId: "writer-id", deletedAt: null };

function responseSetup(opts: {
  article?: { id: string; status: string; authorId: string } | null;
  existing?: { id: string; articleId: string; userId: string; deletedAt: Date | null } | null;
}) {
  const created: unknown[] = [];
  const deleted: string[] = [];
  const service = new ArticleService(
    {
      getById: async () =>
        opts.article === undefined ? { id: ARTICLE, status: "PUBLISHED", authorId: OWNER } : opts.article,
    } as never,
    {} as never,
    {} as never,
    {
      getById: async () => opts.existing ?? null,
      create: async (input: unknown) => {
        created.push(input);
        return input;
      },
      softDelete: async (id: string) => {
        deleted.push(id);
      },
    } as never,
    { articleReviewed: async () => {} } as never,
  );
  return { service, created, deleted };
}

test("responds to a readable article", async () => {
  const { service, created } = responseSetup({});
  await service.createResponse(reader, ARTICLE, { content: "Great piece." });
  assert.deepEqual(created, [
    { articleId: ARTICLE, userId: "reader-id", parentId: undefined, content: "Great piece." },
  ]);
});

test("cannot respond to an article the user cannot read", async () => {
  const { service, created } = responseSetup({
    article: { id: ARTICLE, status: "DRAFTED", authorId: OWNER },
  });
  await assert.rejects(service.createResponse(reader, ARTICLE, { content: "hi" }), NotFoundException);
  assert.deepEqual(created, []);
});

test("replies to a live response on the same article", async () => {
  const { service, created } = responseSetup({ existing: LIVE_PARENT });
  await service.createResponse(reader, ARTICLE, { content: "Agreed.", parentId: "parent-id" });
  assert.equal(created.length, 1);
});

for (const [why, parent] of [
  ["does not exist", null],
  ["is on another article", { ...LIVE_PARENT, articleId: "other-article" }],
  ["was deleted", { ...LIVE_PARENT, deletedAt: new Date() }],
] as const) {
  test(`cannot reply to a response that ${why}`, async () => {
    const { service, created } = responseSetup({ existing: parent });
    await assert.rejects(
      service.createResponse(reader, ARTICLE, { content: "hi", parentId: "parent-id" }),
      NotFoundException,
    );
    assert.deepEqual(created, []);
  });
}

test("the writer can delete their response", async () => {
  const { service, deleted } = responseSetup({ existing: { ...LIVE_PARENT, userId: "reader-id" } });
  await service.deleteResponse(reader, ARTICLE, "parent-id");
  assert.deepEqual(deleted, ["parent-id"]);
});

test("an admin can delete anyone's response", async () => {
  const { service, deleted } = responseSetup({ existing: LIVE_PARENT });
  await service.deleteResponse(user("admin-id", USER_ROLE.ADMIN), ARTICLE, "parent-id");
  assert.deepEqual(deleted, ["parent-id"]);
});

test("another user cannot delete someone else's response", async () => {
  const { service, deleted } = responseSetup({ existing: LIVE_PARENT });
  await assert.rejects(service.deleteResponse(reader, ARTICLE, "parent-id"), ForbiddenException);
  assert.deepEqual(deleted, []);
});

test("deleting a response from a different article is a 404", async () => {
  const { service, deleted } = responseSetup({ existing: { ...LIVE_PARENT, userId: "reader-id", articleId: "other" } });
  await assert.rejects(service.deleteResponse(reader, ARTICLE, "parent-id"), NotFoundException);
  assert.deepEqual(deleted, []);
});

function reviewSetup(status: string, transition: string) {
  const notified: unknown[][] = [];
  const article = { id: ARTICLE, title: "On Rivers", status: "PENDING_REVIEW", authorId: OWNER };
  const service = new ArticleService(
    {
      getById: async () => article,
      updateStatusWithEvent: async () => ({ ...article, status }),
    } as never,
    { assertArticleTransition: () => transition } as never,
    {} as never,
    {} as never,
    {
      articleReviewed: async (...args: unknown[]) => {
        notified.push(args);
      },
    } as never,
  );
  return { service, notified };
}

test("rejecting an article notifies its author with the reason", async () => {
  const { service, notified } = reviewSetup("REJECTED", "REJECTED");
  await service.updateStatus(user("admin-id", USER_ROLE.ADMIN), {
    articleId: ARTICLE,
    event: "REJECT_ARTICLE",
    reason: "Needs a stronger source.",
  });
  assert.deepEqual(notified, [
    [OWNER, { articleId: ARTICLE, articleTitle: "On Rivers", outcome: "REJECTED", reason: "Needs a stronger source." }],
  ]);
});

test("publishing an article notifies its author", async () => {
  const { service, notified } = reviewSetup("PUBLISHED", "PUBLISHED");
  await service.updateStatus(user("admin-id", USER_ROLE.ADMIN), {
    articleId: ARTICLE,
    event: "PUBLISH_ARTICLE",
    reason: "Looks good.",
  });
  assert.equal((notified[0][1] as { outcome: string }).outcome, "PUBLISHED");
});

test("an author's own transitions (like submitting) send no review notification", async () => {
  const { service, notified } = reviewSetup("PENDING_REVIEW", "PENDING_REVIEW");
  await service.updateStatus(user(OWNER, USER_ROLE.AUTHOR), {
    articleId: ARTICLE,
    event: "SUBMIT_ARTICLE",
    reason: "Ready for review.",
  });
  assert.deepEqual(notified, []);
});
