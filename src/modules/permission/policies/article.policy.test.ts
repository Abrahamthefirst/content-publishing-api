import { test } from "node:test";
import assert from "node:assert/strict";
import { ForbiddenException } from "@nestjs/common";
import { ArticlePolicy } from "./article.policy";
import { USER_ROLE } from "../../users/types/user.types";

const policy = new ArticlePolicy();

test("an admin can publish a resubmitted article", () => {
  assert.equal(
    policy.assertTransition(USER_ROLE.ADMIN, "PUBLISH_ARTICLE", "RESUBMITTED"),
    "PUBLISHED",
  );
});

test("an author cannot publish a resubmitted article", () => {
  assert.throws(
    () =>
      policy.assertTransition(USER_ROLE.AUTHOR, "PUBLISH_ARTICLE", "RESUBMITTED"),
    ForbiddenException,
  );
});

test("publishing from review still works", () => {
  assert.equal(
    policy.assertTransition(USER_ROLE.ADMIN, "PUBLISH_ARTICLE", "PENDING_REVIEW"),
    "PUBLISHED",
  );
});
