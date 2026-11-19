import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma.service";
import { parseUuid } from "../../utils/uuid";
import type { ARTICLE_EVENT, ARTICLE_STATUS } from "../article/types/article.types";
import { EVENT_STATUS } from "../event/types/event.types";

@Injectable()
export class ArticleRepository {
  constructor(private prisma: PrismaService) {}

  async create(input: {
    title: string;
    authorId: string;
    content: string;
    status?: ARTICLE_STATUS;
  }) {
    const article = await this.prisma.entities.articles.create({
      ...input,
      authorId: parseUuid(input.authorId),
    });

    return article;
  }

  async getById(id: string) {
    const article = await this.prisma.entities.articles.first({
      id: parseUuid(id),
    });

    if (article) {
      const status = article?.status as ARTICLE_STATUS;

      return { ...article, status, id };
    } else return null;
  }

  async getByAuthorId(userId: string) {
    const articles = await this.prisma.entities.articles
      .where({ authorId: parseUuid(userId) })
      .all();

    return articles;
  }

  async deleteById(id: string) {
    const article = await this.prisma.entities.articles
      .where({ id: parseUuid(id) })
      .delete();

    return article ? { id: article?.id } : null;
  }

  /**
   * Moves an article to `status` and records the transition, with its reason,
   * in the events log. Both writes share one transaction, so a status change is
   * never saved without its event (or the reverse). The event is logged as
   * RESOLVED because the transition has already happened.
   */
  async updateStatusWithEvent(
    id: string,
    status: ARTICLE_STATUS,
    entry: { actorId: string; event: ARTICLE_EVENT; reason: string },
  ) {
    return this.prisma.db.transaction(async (tx) => {
      const article = await tx.orm.public.articles
        .where({ id: parseUuid(id) })
        .update({ status });
      if (!article) return article;

      const actorId = parseUuid(entry.actorId);
      await tx.orm.public.events.create({
        actorId,
        articleId: parseUuid(id),
        event: entry.event,
        reason: entry.reason,
        status: EVENT_STATUS.RESOLVED,
        resolvedById: actorId,
        resolvedAt: new Date(),
      });

      return article;
    });
  }

  async updateStatus(id: string, status: ARTICLE_STATUS) {
    const article = await this.prisma.entities.articles
      .where({ id: parseUuid(id) })
      .update({ status: status });

    return article;
  }

  async get(filters: { status?: ARTICLE_STATUS }) {
    const query = this.filterQueryBuilder(filters);

    return await query.all();
  }

  filterQueryBuilder(filters: { status?: ARTICLE_STATUS }) {
    let query = this.prisma.entities.articles;

    if (filters.status) {
      query = query.where({ status: filters.status });
    }

    return query;
  }
}
