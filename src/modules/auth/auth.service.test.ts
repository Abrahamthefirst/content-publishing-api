import "reflect-metadata";
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { AuthService } from "./auth.service";
import { USER_ROLE } from "../users/types/user.types";

const ACCESS_SECRET = "test-access-secret";
const REFRESH_SECRET = "test-refresh-secret";
const claims = { id: "u-1", email: "jane@example.com", account_type: USER_ROLE.USER };

let jwt: JwtService;
let auth: AuthService;

before(() => {
  process.env.JWT_REFRESH_SECRET = REFRESH_SECRET;
  jwt = new JwtService({ secret: ACCESS_SECRET });
  auth = new AuthService({} as never, jwt, {} as never);
});

test("refreshAuth issues an access token carrying the refresh token's claims", async () => {
  const refresh = jwt.sign(claims, { secret: REFRESH_SECRET, expiresIn: "7d" });

  const { access_token } = await auth.refreshAuth(refresh);

  const decoded = await jwt.verifyAsync(access_token, { secret: ACCESS_SECRET });
  assert.equal(decoded.id, "u-1");
  assert.equal(decoded.email, "jane@example.com");
  assert.equal(decoded.account_type, "USER");
});

test("refreshAuth rejects a missing token", async () => {
  await assert.rejects(auth.refreshAuth(undefined), UnauthorizedException);
});

test("refreshAuth rejects a token not signed with the refresh secret", async () => {
  const accessToken = jwt.sign(claims);
  await assert.rejects(auth.refreshAuth(accessToken), UnauthorizedException);
});

test("refreshAuth rejects an expired refresh token", async () => {
  const expired = jwt.sign(claims, { secret: REFRESH_SECRET, expiresIn: -10 });
  await assert.rejects(auth.refreshAuth(expired), UnauthorizedException);
});
