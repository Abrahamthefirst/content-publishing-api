import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ArticleRepository } from "../repositories/article.repository";
import { ArticleViewRepository } from "../repositories/article-view.repository";
import { authorize } from "../permission/policies/resource.policy.utils";
import type { AuthJWT } from "../auth/types/jwt.types";
import { calculateEarningsKobo, summarizeArticleMetrics } from "./utils/earnings";

@Injectable()
export class MetricsService {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly views: ArticleViewRepository,
  ) {}

  /** Records a device's view of a published article; repeats don't add to the count. */
  async recordView(articleId: string, deviceId: string) {
    const article = await this.articles.getById(articleId);

    if (!article || article.status !== "PUBLISHED") {
      throw new NotFoundException("Article not found");
    }

    await this.views.recordView(articleId, deviceId);
  }

  async getArticleMetrics(user: AuthJWT, articleId: string) {
    const article = await this.articles.getById(articleId);

    if (!article) {
      throw new NotFoundException("Article not found");
    }
    this.assertCanRead(user, article.authorId);

    const uniqueViewers = await this.views.countUniqueViewers(articleId);

    return {
      articleId,
      uniqueViewers,
      earningsKobo: calculateEarningsKobo(uniqueViewers),
    };
  }

  async getAuthorMetrics(user: AuthJWT, authorId: string) {
    this.assertCanRead(user, authorId);

    const articles = await this.articles.getByAuthorId(authorId);
    const viewers = await this.views.countUniqueViewersByArticle(
      articles.map((a) => a.id),
    );

    return {
      authorId,
      ...summarizeArticleMetrics(
        articles.map(({ id, title, status }) => ({ id, title, status })),
        viewers,
      ),
    };
  }

  private assertCanRead(user: AuthJWT, ownerId: string) {
    const allowed = authorize(user.account_type, "ARTICLE_METRICS", "READ", {
      actorId: user.id,
      ownerId,
    });

    if (!allowed) {
      throw new ForbiddenException("cannot view these metrics");
    }
  }
}
