import { ForbiddenException, Injectable, Logger } from "@nestjs/common";
import { ArticleRepository } from "../repositories/article.repository";
import { SavedRepository } from "../repositories/saved.repository";
import { ResponseRepository } from "../repositories/response.repository";
import { buildResponseTree } from "./utils/response-tree";
import { NotificationService } from "../notification/notification.service";
import type { ARTICLE_EVENT, ARTICLE_STATUS } from "./types/article.types";
import { PermissionService } from "../permission/permission.service";
import { NotFoundException } from "@nestjs/common";
import type { AuthJWT } from "../auth/types/jwt.types";
import { USER_ROLE } from "../users/types/user.types";
import { authorize } from "../permission/policies/resource.policy.utils";
import { type RESOURCE } from "../permission/policies/resource.policy";
import { getTracer, withSpan } from "../../observability/tracing";

/** Published articles are readable by anyone signed in; others only by their author and admins. */
export function canReadArticle(
  user: AuthJWT,
  article: { status: string; authorId: string },
): boolean {
  return (
    article.status === "PUBLISHED" ||
    user.account_type === USER_ROLE.ADMIN ||
    article.authorId === user.id
  );
}

/** Article events that end a review and are worth telling the author about. */
const REVIEW_OUTCOMES: Partial<Record<ARTICLE_EVENT, "PUBLISHED" | "REJECTED">> = {
  PUBLISH_ARTICLE: "PUBLISHED",
  REJECT_ARTICLE: "REJECTED",
};

@Injectable()
export class ArticleService {
  constructor(
    private articleRepository: ArticleRepository,
    private permissions: PermissionService,
    private savedRepository: SavedRepository,
    private responseRepository: ResponseRepository,
    private notifications: NotificationService,
  ) {}

  private readonly logger = new Logger(ArticleService.name);
  private readonly tracer = getTracer("article.service");
  name: RESOURCE = "ARTICLE";

  async create(
    userId: string,
    input: {
      title: string;
      authorId: string;
      content: string;
    },
  ) {
    const article = await this.articleRepository.create({
      ...input,
      authorId: userId,
      status: "DRAFTED",
    });

    return article;
  }

  async getById(id: string) {
    const article = await this.articleRepository.getById(id);

    return article;
  }

  async getReadableById(user: AuthJWT, id: string) {
    const article = await this.articleRepository.getById(id);

    if (!article || !canReadArticle(user, article)) {
      throw new NotFoundException("Article not found");
    }
    return article;
  }

  async getArticles(filters: { status: ARTICLE_STATUS }) {
    const articles = await this.articleRepository.get(filters);

    

    return articles;
  }

  async getArticlesByUserId(userId: string) {
    const articles = await this.articleRepository.getByAuthorId(userId);

    return articles;
  }

  async delete(user: AuthJWT, articleId: string) {
    const article = await this.articleRepository.getById(articleId);
    if (!article) {
      throw new NotFoundException("Article not found");
    }
    const can = authorize(user.account_type, "ARTICLE", "DELETE", {
      actorId: user.id,
      ownerId: article.authorId,
    });

    if (!can) {
      throw new ForbiddenException("cannot carry out action");
    }
    const result = await this.articleRepository.deleteById(articleId);
    if (!result) {
      throw new ForbiddenException("cannot delete article");

      //I need to handle this
    }
    return result;
  }

  async updateStatus(
    user: AuthJWT,
    input: { articleId: string; event: ARTICLE_EVENT; reason: string },
  ) {
    // Span name: low-cardinality and stable. NEVER interpolate an id into it -
    // the name is what the backend groups by to build latency percentiles, so
    // `article.update_status` must cover every call, with the id as an
    // attribute instead.
    return withSpan(
      this.tracer,
      "article.update_status",
      {
        // Attributes are the dimensions you will filter and group by later.
        // High cardinality (ids) is fine on spans - it is the whole point.
        "article.id": input.articleId,
        "article.event": input.event,
        "enduser.id": user.id,
        "enduser.role": user.account_type,
      },
      async (span) => {
        const article = await this.articleRepository.getById(input.articleId);
        if (!article) {
          this.logger.warn("article.update.not_found", {
            articleId: input.articleId,
            actorId: user.id,
          });
          throw new NotFoundException("Article not found");
        }

        // Attributes discovered mid-span get added as you learn them.
        span.setAttribute("article.status.from", article.status);

        const nextStatus = this.permissions.assertArticleTransition(
          user.account_type,
          input.event,
          article.status,
        );
        span.setAttribute("article.status.to", nextStatus);

        const can = authorize(user.account_type, "ARTICLE", "UPDATE", {
          actorId: user.id,
          ownerId: article.authorId,
        });

        if (!can) {
          // Span EVENTS are timestamped notes inside a span. Use one when
          // something notable happened at a point in time but does not deserve
          // its own span (no meaningful duration to measure).
          span.addEvent("authorization.denied", {
            "authz.resource": "ARTICLE",
            "authz.action": "UPDATE",
            "authz.owner_matched": article.authorId === user.id,
          });
          throw new ForbiddenException("cannot carry out action");
        }

        // The status change and its event-log entry commit together.
        const updatedArticle = await this.articleRepository.updateStatusWithEvent(
          input.articleId,
          nextStatus,
          { actorId: user.id, event: input.event, reason: input.reason },
        );

        if (!updatedArticle) {
          throw new Error("article status update returned no row");
        }
        this.logger.log("article.update.succeeded", {
          articleId: updatedArticle.id,
          actorId: user.id,
        });

        // After the commit. Not awaited: the request doesn't wait on Novu, and
        // NotificationService never throws.
        const outcome = REVIEW_OUTCOMES[input.event];
        if (outcome && article.authorId !== user.id) {
          void this.notifications.articleReviewed(article.authorId, {
            articleId: input.articleId,
            articleTitle: article.title,
            outcome,
            reason: input.reason,
          });
        }

        return updatedArticle;
      },
    );
  }

  /** Saves an article for the user. Only articles they can read may be saved. */
  async save(user: AuthJWT, articleId: string) {
    await this.getReadableById(user, articleId);
    return this.savedRepository.save(user.id, articleId);
  }

  async unsave(user: AuthJWT, articleId: string) {
    const removed = await this.savedRepository.remove(user.id, articleId);
    if (!removed) {
      throw new NotFoundException("Saved article not found");
    }
    return removed;
  }

  async getSaved(user: AuthJWT) {
    const rows = await this.savedRepository.listByUserId(user.id);
    return rows.filter((row) => row.article && canReadArticle(user, row.article));
  }

  /**
   * Adds a response to an article the user can read. With parentId it is a
   * reply, and the parent must be a live response on the same article.
   */
  async createResponse(
    user: AuthJWT,
    articleId: string,
    input: { content: string; parentId?: string },
  ) {
    await this.getReadableById(user, articleId);

    if (input.parentId) {
      const parent = await this.responseRepository.getById(input.parentId);
      if (!parent || String(parent.articleId) !== articleId || parent.deletedAt) {
        throw new NotFoundException("Response to reply to not found");
      }
    }

    return this.responseRepository.create({
      articleId,
      userId: user.id,
      parentId: input.parentId,
      content: input.content,
    });
  }

  /** The article's responses as a thread (top-level responses with nested replies). */
  async getResponses(user: AuthJWT, articleId: string) {
    await this.getReadableById(user, articleId);
    const rows = await this.responseRepository.listByArticleId(articleId);
    return buildResponseTree(
      rows.map((r) => ({
        id: String(r.id),
        userId: String(r.userId),
        parentId: r.parentId === null ? null : String(r.parentId),
        content: r.content,
        deletedAt: r.deletedAt,
        createdAt: r.createdAt,
      })),
    );
  }

  /** Only the response's writer or an admin may delete it. Replies under it stay. */
  async deleteResponse(user: AuthJWT, articleId: string, responseId: string) {
    const response = await this.responseRepository.getById(responseId);
    if (!response || String(response.articleId) !== articleId || response.deletedAt) {
      throw new NotFoundException("Response not found");
    }
    if (String(response.userId) !== user.id && user.account_type !== USER_ROLE.ADMIN) {
      throw new ForbiddenException("cannot delete this response");
    }

    await this.responseRepository.softDelete(responseId);
    return { id: responseId };
  }
}
