import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma.service";
import { parseUuid } from "../../utils/uuid";

@Injectable()
export class ArticleViewRepository {
  constructor(private prisma: PrismaService) {}

  /** Records a view once per device; repeat calls leave the existing row alone. */
  async recordView(articleId: string, deviceId: string) {
    const key = {
      articleId: parseUuid(articleId),
      deviceId: parseUuid(deviceId),
    };

    return this.prisma.entities.article_views.upsert({
      create: key,
      update: {},
      conflictOn: key,
    });
  }

  async countUniqueViewers(articleId: string): Promise<number> {
    const { viewers } = await this.prisma.entities.article_views
      .where({ articleId: parseUuid(articleId) })
      .aggregate((a) => ({ viewers: a.count() }));

    return Number(viewers);
  }

  /** Unique viewers keyed by article id; articles with no views are absent. */
  async countUniqueViewersByArticle(
    articleIds: readonly string[],
  ): Promise<Map<string, number>> {
    if (articleIds.length === 0) {
      return new Map();
    }

    const ids = articleIds.map(parseUuid);
    const groups = await this.prisma.entities.article_views
      .where((v) => v.articleId.in(ids))
      .groupBy("articleId")
      .aggregate((a) => ({ viewers: a.count() }));

    return new Map(groups.map((g) => [String(g.articleId), Number(g.viewers)]));
  }
}
