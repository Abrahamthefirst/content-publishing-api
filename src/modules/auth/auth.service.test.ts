import "reflect-metadata";
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { NotFoundException, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { AuthService } from "./auth.service";
import { USER_ROLE } from "../users/types/user.types";
import type { UserRepository } from "../repositories/user.repository";

const ACCESS_SECRET = "test-access-secret";
const REFRESH_SECRET = "test-refresh-secret";
const claims = { id: "u-1", email: "jane@example.com", account_type: USER_ROLE.USER };

type FakeUser = {
  id: string;
  email: string;
  type: string;
  subscriptions: { tier: string; status: string }[];
};

let jwt: JwtService;

function makeAuth(user: FakeUser | null) {
  const repo = { getById: async () => user } as unknown as UserRepository;
  return new AuthService(repo, jwt, {} as never);
}

function refreshTokenFor(c: object = claims) {
  return jwt.sign(c, { secret: REFRESH_SECRET, expiresIn: "7d" });
}

before(() => {
  process.env.JWT_REFRESH_SECRET = REFRESH_SECRET;
  jwt = new JwtService({ secret: ACCESS_SECRET });
});

test("refreshAuth signs claims from the database, not the old token", async () => {
  // Role changed to AUTHOR and a PRO subscription started since the refresh token was issued.
  const auth = makeAuth({
    id: "u-1",
    email: "jane@example.com",
    type: "AUTHOR",
    subscriptions: [{ tier: "PRO", status: "ACTIVE" }],
  });

  const { access_token } = await auth.refreshAuth(refreshTokenFor());

  const decoded = await jwt.verifyAsync(access_token, { secret: ACCESS_SECRET });
  assert.equal(decoded.id, "u-1");
  assert.equal(decoded.account_type, "AUTHOR");
  assert.equal(decoded.sub_tier, "PRO");
  assert.equal(decoded.sub_status, "ACTIVE");
});

test("refreshAuth works for a user with no active subscription", async () => {
  const auth = makeAuth({ id: "u-1", email: "jane@example.com", type: "USER", subscriptions: [] });

  const { access_token } = await auth.refreshAuth(refreshTokenFor());

  const decoded = await jwt.verifyAsync(access_token, { secret: ACCESS_SECRET });
  assert.equal(decoded.sub_tier, undefined);
  assert.equal(decoded.sub_status, undefined);
});

test("refreshAuth rejects a token for a user that no longer exists", async () => {
  await assert.rejects(makeAuth(null).refreshAuth(refreshTokenFor()), NotFoundException);
});

test("refreshAuth rejects a missing token", async () => {
  await assert.rejects(makeAuth(null).refreshAuth(undefined), UnauthorizedException);
});

test("refreshAuth rejects a token not signed with the refresh secret", async () => {
  await assert.rejects(makeAuth(null).refreshAuth(jwt.sign(claims)), UnauthorizedException);
});

test("refreshAuth rejects an expired refresh token", async () => {
  const expired = jwt.sign(claims, { secret: REFRESH_SECRET, expiresIn: -10 });
  await assert.rejects(makeAuth(null).refreshAuth(expired), UnauthorizedException);
});
