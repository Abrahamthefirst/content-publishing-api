import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma.service";
import { parseUuid } from "../../utils/uuid";
import { Entity } from "../../entities/entities";
import { withEntity } from "../../errors/prisma-entity";

@Injectable()
export class PaymentRepository {
  constructor(private prisma: PrismaService) {}

  async create(
    userId: string,
    input: {
      subscriptionId?: string;
      reference: string;
      amount: number;
      currency: string;
      paidAt: string;
      status: string;
    },
  ) {
    const { subscriptionId, paidAt, ...rest } = input;
    return withEntity(Entity.Payment, () =>
      this.prisma.entities.payments.create({
        ...rest,
        paidAt: new Date(paidAt),
        userId: parseUuid(userId),
        subscriptionId: subscriptionId ? parseUuid(subscriptionId) : null,
      }),
    );
  }

  async getById(id: string) {
    try {
      const user = await this.prisma.entities.payments.first({
        id: parseUuid(id),
      });
      return user;
    } catch (error) {
      throw error;
    }
  }

  async getPaymentsBySubscriptionId(subscriptionId: string) {
    try {
      const subscriptions = await this.prisma.entities.payments
        .where({ subscriptionId: parseUuid(subscriptionId) })
        .all();

      return subscriptions;
    } catch (error) {
      throw error;
    }
  }

  
  async deleteById(id: string) {
    return withEntity(Entity.Payment, () =>
      this.prisma.entities.payments.where({ id: parseUuid(id) }).delete(),
    );
  }
}
