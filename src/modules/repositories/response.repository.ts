import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma.service";
import { parseUuid } from "../../utils/uuid";

@Injectable()
export class ResponseRepository {
  constructor(private prisma: PrismaService) {}

  async create(input: {
    articleId: string;
    userId: string;
    parentId?: string;
    content: string;
  }) {
    return this.prisma.entities.responses.create({
      articleId: parseUuid(input.articleId),
      userId: parseUuid(input.userId),
      parentId: input.parentId ? parseUuid(input.parentId) : null,
      content: input.content,
    });
  }

  async getById(id: string) {
    return this.prisma.entities.responses.first({ id: parseUuid(id) });
  }

  /** Every response on the article, replies included, oldest first. */
  async listByArticleId(articleId: string) {
    return this.prisma.entities.responses
      .where({ articleId: parseUuid(articleId) })
      .orderBy((r) => r.createdAt.asc())
      .all();
  }

  /** Marks the response deleted and wipes its text; replies under it stay. */
  async softDelete(id: string) {
    return this.prisma.entities.responses
      .where({ id: parseUuid(id) })
      .update({ deletedAt: new Date(), content: "" });
  }
}
