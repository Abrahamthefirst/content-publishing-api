import { Injectable } from "@nestjs/common";
import { PrismaService, type DbTx } from "../../prisma.service";
import { parseUuid } from "../../utils/uuid";
import { Entity } from "../../entities/entities";
import { withEntity } from "../../errors/prisma-entity";
import type { PaystackTransactionStatus } from "../payment/types/payment.types";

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
      status: PaystackTransactionStatus;
      channel?: string;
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

  async getPaymentByReference(reference: string) {
    const payment = await this.prisma.entities.payments
      .where({ reference: reference })
      .first();
    return payment;
  }

  async updatePaymentByReference(
    reference: string,
    input: {
      status: PaystackTransactionStatus;
      amount: number;
      reference: string;
      paidAt: string  | null ;
      channel: string;
      currency: string;
    },
  ) {}
  /**
   * Flips a payment to success unless it already is. Returns the updated row,
   * or null if no payment has that reference or it was already successful.
   * The conditional UPDATE is atomic, so concurrent webhook deliveries can't
   * both succeed.
   */
  async markSuccessIfNotAlready(
    tx: DbTx,
    reference: string,
    input: { paidAt: Date; channel: string | null },
  ) {
    return tx.orm.public.payments
      .where({ reference })
      .where((p) => p.status.neq("success"))
      .update({ status: "success", paidAt: input.paidAt, channel: input.channel });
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
