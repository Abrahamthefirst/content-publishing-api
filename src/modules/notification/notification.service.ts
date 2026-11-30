import { Injectable, Logger } from "@nestjs/common";
import { articleReviewedWorkflow } from "./workflows/article-reviewed.workflow";

type Trigger<P> = (event: { to: string; payload: P }) => Promise<unknown>;


@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  triggers: { articleReviewed: Trigger<ArticleReviewedPayload> } = {
    articleReviewed: (event) => articleReviewedWorkflow.trigger(event),
  };

  async articleReviewed(authorId: string, payload: ArticleReviewedPayload) {
    await this.send("article-reviewed", () =>
      this.triggers.articleReviewed({
        // Novu subscriber id is the user id; no personal data is sent as an id.
        to: authorId,
        payload,
      }),
    );
  }

  private async send(workflowId: string, trigger: () => Promise<unknown>) {
    try {
      await trigger();
    } catch (error) {
      this.logger.error("notification.trigger.failed", {
        workflowId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}

export type ArticleReviewedPayload = {
  articleId: string;
  articleTitle: string;
  outcome: "PUBLISHED" | "REJECTED";
  reason: string;
};
