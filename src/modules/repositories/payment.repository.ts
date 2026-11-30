import { Injectable } from "@nestjs/common";
import { PrismaService, type DbTx } from "../../prisma.service";
import { parseUuid } from "../../utils/uuid";
import { Entity } from "../../entities/entities";
import { withEntity } from "../../errors/prisma-entity";
import type { PaystackTransactionStatus } from "../payment/types/payment.types";

/** Equality filters on payments table fields. Unset fields are ignored. */
export type PaymentFilter = {
  id?: string;
  /**
   * Omit to query across all users (admin use only). The repository does no
   * authorization: callers must decide who may leave this out.
   */
  userId?: string;
  subscriptionId?: string;
  reference?: string;
  amount?: number;
  currency?: string;
  purpose?: string;
  channel?: string;
  status?: PaystackTransactionStatus;
  /** Range on createdAt: `from` inclusive, `to` exclusive. Either may be omitted. */
  createdAt?: { from?: Date; to?: Date };
  /** true: authorization_url is set; false: it is null. Omit to ignore. */
  hasAuthorizationUrl?: boolean;
};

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
    input: { paidAt: Date; channel: string | null; gatewayFees: number | null },
  ) {
    return tx.orm.public.payments
      .where({ reference })
      .where((p) => p.status.neq("success"))
      .update({
        status: "success",
        paidAt: input.paidAt,
        channel: input.channel,
        gatewayFees: input.gatewayFees,
      });
  }

  /**
   * Flips a payment to reversed (refunded) unless it already is. Returns the
   * updated row, or null if no payment has that reference or it was already
   * reversed. Atomic like markSuccessIfNotAlready, so a repeated refund
   * webhook can't apply twice.
   */
  async markReversedIfNotAlready(tx: DbTx, reference: string) {
    return tx.orm.public.payments
      .where({ reference })
      .where((p) => p.status.neq("reversed"))
      .update({ status: "reversed" });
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

  /** Most recent payment matching every set field of the filter, or null. */
  async findPayment(filter: PaymentFilter) {
    return this.buildPaymentFilter(filter)
      .orderBy((p) => p.createdAt.desc())
      .first();
  }

  buildPaymentFilter(filter: PaymentFilter) {
    let query = this.prisma.entities.payments;

    if (filter.id) {
      query = query.where({ id: parseUuid(filter.id) });
    }
    if (filter.userId) {
      query = query.where({ userId: parseUuid(filter.userId) });
    }
    if (filter.subscriptionId) {
      query = query.where({ subscriptionId: parseUuid(filter.subscriptionId) });
    }
    if (filter.reference) {
      query = query.where({ reference: filter.reference });
    }
    if (filter.amount !== undefined) {
      query = query.where({ amount: filter.amount });
    }
    if (filter.currency) {
      query = query.where({ currency: filter.currency });
    }
    if (filter.purpose) {
      query = query.where({ purpose: filter.purpose });
    }
    if (filter.channel) {
      query = query.where({ channel: filter.channel });
    }
    if (filter.status) {
      query = query.where({ status: filter.status });
    }
    if (filter.createdAt?.from) {
      const from = filter.createdAt.from;
      query = query.where((p) => p.createdAt.gte(from));
    }
    if (filter.createdAt?.to) {
      const to = filter.createdAt.to;
      query = query.where((p) => p.createdAt.lt(to));
    }
    if (filter.hasAuthorizationUrl === true) {
      query = query.where((p) => p.authorization_url.isNotNull());
    } else if (filter.hasAuthorizationUrl === false) {
      query = query.where((p) => p.authorization_url.isNull());
    }

    return query;
  }

  /** Sets the payment's status. Returns the updated row, or null if no payment has that id. */
  async updateStatusById(id: string, status: PaystackTransactionStatus) {
    return withEntity(Entity.Payment, () =>
      this.prisma.entities.payments
        .where({ id: parseUuid(id) })
        .update({ status }),
    );
  }

  async deleteById(id: string) {
    return withEntity(Entity.Payment, () =>
      this.prisma.entities.payments.where({ id: parseUuid(id) }).delete(),
    );
  }
}
