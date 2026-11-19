export type ResponseRow = {
  id: string;
  userId: string;
  parentId: string | null;
  content: string;
  deletedAt: Date | string | null;
  createdAt: Date | string;
};

export type ResponseNode = {
  id: string;
  /** null when the response was deleted. */
  userId: string | null;
  /** null when the response was deleted. */
  content: string | null;
  deleted: boolean;
  createdAt: Date | string;
  replies: ResponseNode[];
};

/**
 * Turns an article's flat response rows into a thread. Rows keep their input
 * order within each level, so pass them oldest first. A deleted response stays
 * as a "[deleted]" placeholder only while it still has visible replies under it;
 * otherwise it is dropped.
 */
export function buildResponseTree(rows: readonly ResponseRow[]): ResponseNode[] {
  const nodes = new Map<string, ResponseNode>();
  for (const row of rows) {
    const deleted = row.deletedAt !== null;
    nodes.set(row.id, {
      id: row.id,
      userId: deleted ? null : row.userId,
      content: deleted ? null : row.content,
      deleted,
      createdAt: row.createdAt,
      replies: [],
    });
  }

  const roots: ResponseNode[] = [];
  for (const row of rows) {
    const node = nodes.get(row.id);
    if (!node) continue;
    const parent = row.parentId ? nodes.get(row.parentId) : undefined;
    // A reply whose parent is missing is shown at the top level rather than lost.
    (parent ? parent.replies : roots).push(node);
  }

  return prune(roots);
}

function prune(nodes: ResponseNode[]): ResponseNode[] {
  const kept: ResponseNode[] = [];
  for (const node of nodes) {
    node.replies = prune(node.replies);
    if (!node.deleted || node.replies.length > 0) {
      kept.push(node);
    }
  }
  return kept;
}
