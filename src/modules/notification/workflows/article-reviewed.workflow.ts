import { workflow } from "../novu";

export const ARTICLE_REVIEWED_WORKFLOW_ID = "article-reviewed";

const payloadSchema = {
  type: "object",
  properties: {
    articleId: { type: "string" },
    articleTitle: { type: "string" },
    outcome: { type: "string", enum: ["PUBLISHED", "REJECTED"] },
    reason: { type: "string" },
  },
  required: ["articleId", "articleTitle", "outcome", "reason"],
  additionalProperties: false,
} as const;

export const articleReviewedWorkflow = workflow(
  ARTICLE_REVIEWED_WORKFLOW_ID,
  async ({ step, payload }) => {
    const published = payload.outcome === "PUBLISHED";
    const subject = published
      ? `"${payload.articleTitle}" is published`
      : `"${payload.articleTitle}" needs changes`;
    const body = published
      ? `Your article "${payload.articleTitle}" is now live.`
      : `Your article "${payload.articleTitle}" was not approved. Reviewer's note: ${payload.reason}`;

    await step.inApp("in-app", async () => ({ subject, body }));
    await step.email("email", async () => ({ subject, body }));
  },
  { payloadSchema },
);
