import { ForbiddenException, Injectable, Logger } from "@nestjs/common";
import { ArticleRepository } from "../repositories/article.repository";
import type { ARTICLE_EVENT, ARTICLE_STATUS } from "./types/article.types";
import { PermissionService } from "../permission/permission.service";
import { NotFoundException } from "@nestjs/common";
import type { AuthJWT } from "../auth/types/jwt.types";
import { authorize } from "../permission/policies/resource.policy.utils";
import { type RESOURCE } from "../permission/policies/resource.policy";
import { getTracer, withSpan } from "../../observability/tracing";

@Injectable()
export class ArticleService {
  constructor(
    private articleRepository: ArticleRepository,
    private permissions: PermissionService,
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
    input: { articleId: string; event: ARTICLE_EVENT },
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

        const updatedArticle = await this.articleRepository.updateStatus(
          input.articleId,
          nextStatus,
        );

        if (!updatedArticle) {
          throw new Error("article status update returned no row");
        }
        this.logger.log("article.update.succeeded", {
          articleId: updatedArticle.id,
          actorId: user.id,
        });

        return updatedArticle;
      },
    );
  }
}
