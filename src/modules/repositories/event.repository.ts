import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma.service";
import { parseUuid } from "../../utils/uuid";
import { EVENT_STATUS } from "../event/types/event.types";
import type { ARTICLE_EVENT } from "../article/types/article.types";

@Injectable()
export class EventRepository {
  constructor(private prisma: PrismaService) {}

  //   handling resolution of multiple Event
  // I am putting resolved at in create for ease of use, but I know it will pose a problem when things become concurrent
  async create(input: {
    actorId: string;
    articleId?: string;
    status: EVENT_STATUS;
    event: ARTICLE_EVENT;
    resolvedAt?: string;
    reason: string;
  }) {
    const event = await this.prisma.entities.events.create({
      ...input,
      status: input.status,
      event: input.event,
      reason: input.reason,
      resolvedAt: input.resolvedAt ? new Date(input.resolvedAt) : null,
      articleId: parseUuid(input.articleId),
      actorId: parseUuid(input.actorId),
    });
    return event;
  }

  // In the case of updating the status of an event the actorId is almost always going to be the same as the resolvedById, and it's probably the only thing we would like to update
  // but now I a thinkign if an event should  even be updated in the first place
  async update(
    id: string,
    input: { status?: EVENT_STATUS; resolvedAt?: string },
  ) {
    const event = await this.prisma.entities.events
      .where({ id: parseUuid(id) })
      .update({
        status: input.status,
        resolvedAt: input.resolvedAt ? new Date(input.resolvedAt) : undefined,
      });

    return event;
  }

  async getByUserId(
    userId: string,
    filters: { status?: EVENT_STATUS; actorId?: string },
  ) {
    const query = this.filterQueryBuilder({
      ...filters,
      actorId: filters.actorId ?? userId,
    });

    const events = await query.all();
    return events;
  }

  async getById(id: string) {
    const event = await this.prisma.entities.events.first({
      id: parseUuid(id),
    });
    return event;
  }

  async updateStatus(id: string, status: EVENT_STATUS) {
    const article = await this.prisma.entities.events
      .where({ id: parseUuid(id) })
      .update({ status: status });

    return article;
  }

  async get(filters: { status?: EVENT_STATUS; actorId?: string }) {
    const query = this.filterQueryBuilder(filters);

    return await query.all();
  }

  filterQueryBuilder(filters: { status?: EVENT_STATUS; actorId?: string }) {
    let query = this.prisma.entities.events;

    if (filters.status) {
      query = query.where({ status: filters.status });
    }

    if (filters.actorId) {
      query = query.where({ actorId: parseUuid(filters.actorId) });
    }

    return query;
  }
}
