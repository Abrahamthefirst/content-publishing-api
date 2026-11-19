import { test } from "node:test";
import assert from "node:assert/strict";
import { buildResponseTree, type ResponseRow } from "./response-tree";

const row = (id: string, parentId: string | null, deleted = false): ResponseRow => ({
  id,
  userId: `user-${id}`,
  parentId,
  content: `text ${id}`,
  deletedAt: deleted ? new Date() : null,
  createdAt: "2026-11-18T00:00:00Z",
});

const shape = (nodes: ReturnType<typeof buildResponseTree>): unknown =>
  nodes.map((n) => ({ id: n.id, ...(n.deleted ? { deleted: true } : {}), replies: shape(n.replies) }));

test("nests replies under their parents and keeps order within a level", () => {
  const tree = buildResponseTree([row("a", null), row("b", null), row("a1", "a"), row("a1x", "a1"), row("a2", "a")]);
  assert.deepEqual(shape(tree), [
    { id: "a", replies: [{ id: "a1", replies: [{ id: "a1x", replies: [] }] }, { id: "a2", replies: [] }] },
    { id: "b", replies: [] },
  ]);
});

test("a deleted response with live replies stays as a placeholder with no text or writer", () => {
  const [a] = buildResponseTree([row("a", null, true), row("a1", "a")]);
  assert.equal(a.deleted, true);
  assert.equal(a.content, null);
  assert.equal(a.userId, null);
  assert.equal(a.replies[0].content, "text a1");
});

test("deleted responses with nothing live beneath them are dropped", () => {
  const tree = buildResponseTree([row("a", null, true), row("a1", "a", true), row("b", null)]);
  assert.deepEqual(shape(tree), [{ id: "b", replies: [] }]);
});

test("a reply whose parent is missing shows at the top level", () => {
  assert.deepEqual(shape(buildResponseTree([row("orphan", "gone")])), [{ id: "orphan", replies: [] }]);
});

test("no rows gives an empty thread", () => {
  assert.deepEqual(buildResponseTree([]), []);
});
