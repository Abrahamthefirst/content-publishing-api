import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma.service";
import { parseUuid } from "../../utils/uuid";

@Injectable()
export class SavedRepository {
  constructor(private prisma: PrismaService) {}

  /** Saves an article for a user; saving it again leaves the existing row alone. */
  async save(userId: string, articleId: string) {
    const key = {
      userId: parseUuid(userId),
      articleId: parseUuid(articleId),
    };

    return this.prisma.entities.saved.upsert({
      create: key,
      update: {},
      conflictOn: key,
    });
  }

  /** Returns the removed row, or null when the user had not saved the article. */
  async remove(userId: string, articleId: string) {
    const row = await this.prisma.entities.saved
      .where({ userId: parseUuid(userId), articleId: parseUuid(articleId) })
      .delete();

    return row ? { id: row.id } : null;
  }

  /** The user's saved articles, most recently saved first. */
  async listByUserId(userId: string) {
    return this.prisma.entities.saved
      .where({ userId: parseUuid(userId) })
      .orderBy((s) => s.createdAt.desc())
      .include("article", (a) =>
        a.select("id", "title", "status", "authorId", "createdAt"),
      )
      .all();
  }
}
