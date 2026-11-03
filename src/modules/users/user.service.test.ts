import "reflect-metadata";
import { test } from "node:test";
import assert from "node:assert/strict";
import { NotFoundException } from "@nestjs/common";
import { UserService } from "./user.service";
import type { UserRepository } from "../repositories/user.repository";

function makeRepo(user: { id: string; email: string } | null) {
  const deleted: string[] = [];
  const repo = {
    getByEmail: async (email: string) => (user && user.email === email ? user : null),
    deleteById: async (id: string) => {
      deleted.push(id);
      return user;
    },
  } as unknown as UserRepository;
  return { repo, deleted };
}

test("deleteUserDataByEmail deletes the user found by email", async () => {
  const { repo, deleted } = makeRepo({ id: "u-1", email: "jane@example.com" });
  const result = await new UserService(repo).deleteUserDataByEmail("jane@example.com");

  assert.deepEqual(result, { id: "u-1", email: "jane@example.com" });
  assert.deepEqual(deleted, ["u-1"]);
});

test("deleteUserDataByEmail throws NotFound and deletes nothing for unknown email", async () => {
  const { repo, deleted } = makeRepo(null);

  await assert.rejects(
    new UserService(repo).deleteUserDataByEmail("nobody@example.com"),
    NotFoundException,
  );
  assert.deepEqual(deleted, []);
});
