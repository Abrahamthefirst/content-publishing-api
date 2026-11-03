import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma.service";
import type { SubscriptionTier } from "../subscription/utils/subscription.utils";
import { parseUuid } from "../../utils/uuid";
import { Entity } from "../../entities/entities";
import { withEntity } from "../../errors/prisma-entity";

@Injectable()
export class SubscriptionRepository {
  constructor(private prisma: PrismaService) {}

  async create(input: { userId: string; tier: SubscriptionTier }) {
    return withEntity(Entity.Subscription, () =>
      this.prisma.entities.subscriptions.create({
        userId: parseUuid(input.userId),
        tier: input.tier,
      }),
    );
  }

  async getById(id: string) {
    try {
      const user = await this.prisma.entities.users.first({
        id: parseUuid(id),
      });
      return user;
    } catch (error) {
      throw error;
    }
  }

  async getSubscriptionsByUserId(userId: string) {
    try {
      const subscriptions = await this.prisma.entities.subscriptions
        .where({ userId: parseUuid(userId) })
        .all();

      return subscriptions;
    } catch (error) {
      throw error;
    }
  }

  async getSubscriptionsByTier(tier: SubscriptionTier) {
    try {
      const subscriptions = await this.prisma.entities.subscriptions
        .where({ tier: tier })
        .all();

      return subscriptions;
    } catch (error) {
      throw error;
    }
  }
  async deleteById(id: string) {
    return withEntity(Entity.User, () =>
      this.prisma.entities.users.where({ id: parseUuid(id) }).delete(),
    );
  }
}
