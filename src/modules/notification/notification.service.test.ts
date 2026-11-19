import { test } from "node:test";
import assert from "node:assert/strict";
import { NotificationService } from "./notification.service";

const payload = {
  articleId: "a-1",
  articleTitle: "On Rivers",
  outcome: "REJECTED" as const,
  reason: "Needs a source.",
};

test("articleReviewed triggers Novu with the author's user id as the subscriber", async () => {
  const service = new NotificationService();
  const sent: unknown[] = [];
  service.triggers = { articleReviewed: async (event) => void sent.push(event) };

  await service.articleReviewed("author-1", payload);
  assert.deepEqual(sent, [{ to: "author-1", payload }]);
});

test("a Novu failure is swallowed so it never fails the caller", async () => {
  const service = new NotificationService();
  service.triggers = {
    articleReviewed: async () => {
      throw new Error("novu down");
    },
  };

  await assert.doesNotReject(service.articleReviewed("author-1", payload));
});
