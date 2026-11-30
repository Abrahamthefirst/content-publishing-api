import { Injectable } from "@nestjs/common";
import { PrismaService, type DbTx } from "../../prisma.service";
import {
  nextBillingPeriod,
  withoutLatestPeriod,
} from "../subscription/utils/billing-period";
import { or } from "@prisma/orm-postgres/orm-client";
import type {
  SubscriptionStatus,
  SubscriptionTier,
} from "../subscription/utils/subscription.utils";
import { parseUuid } from "../../utils/uuid";
import { Entity } from "../../entities/entities";
import { withEntity } from "../../errors/prisma-entity";

export type SubscriptionFilter = {
  /**
   * Omit to query across all users (admin use only). The repository does no
   * authorization: callers must decide who may leave this out.
   */
  userId?: string;
  status?: SubscriptionStatus;
  tier?: SubscriptionTier;
  active?: boolean;
  from?: Date;
  to?: Date;
  now?: Date;
  order?: "asc" | "desc";
  limit?: number;
  offset?: number;
};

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

  async getSubscriptions(filter: SubscriptionFilter) {
    return this.buildSubscriptionFilter(filter)
      .orderBy((s) =>
        filter.order === "asc" ? s.createdAt.asc() : s.createdAt.desc(),
      )
      .skip(filter.offset ?? 0)
      .take(filter.limit ?? 20)
      .all();
  }
 
  buildSubscriptionFilter(filter: SubscriptionFilter) {
    const now = filter.now ?? new Date();
    let query = this.prisma.entities.subscriptions;

    if (filter.userId) {
      query = query.where({ userId: parseUuid(filter.userId) });
    }
    if (filter.status) {
      query = query.where({ status: filter.status });
    }
    if (filter.tier) {
      query = query.where({ tier: filter.tier });
    }
    if (filter.from) {
      const from = filter.from;
      query = query.where((s) => s.createdAt.gte(from));
    }
    if (filter.to) {
      const to = filter.to;
      query = query.where((s) => s.createdAt.lt(to));
    }

    // status stays ACTIVE after endDate passes, so "active" must check both.
    if (filter.active === true) {
      query = query
        .where({ status: "ACTIVE" })
        .where((s) => s.endDate.gt(now));
    } else if (filter.active === false) {
      query = query.where((s) =>
        or(s.status.neq("ACTIVE"), s.endDate.isNull(), s.endDate.lte(now)),
      );
    }

    return query;
  }
  

  /** The subscription granting access now (ACTIVE, endDate > now), latest end first. */
  async getCurrentSubscription(userId: string, now: Date = new Date()) {
    return this.buildSubscriptionFilter({ userId, active: true, now })
      .orderBy((s) => s.endDate.desc())
      .first();
  }

  /**
   * Activates (or extends) a subscription by one paid month and clears any
   * pending cancellation. NOT idempotent: each call adds a month. Run it in
   * the same transaction that marks the payment successful, so a payment can
   * only ever extend the subscription once.
   */
  async applyPaidPeriod(tx: DbTx, subscriptionId: string, paidAt: Date) {
    const id = parseUuid(subscriptionId);
    const sub = await tx.orm.public.subscriptions.first({ id });

    if (!sub) {
      return null;
    }

    const period = nextBillingPeriod(sub, paidAt);

    return tx.orm.public.subscriptions.where({ id }).update({
      status: "ACTIVE",
      billingAnchor: period.anchor,
      startDate: period.start,
      endDate: period.end,
      cancelledAt: null,
    });
  }

  /**
   * Takes the latest paid period off a subscription because its payment was
   * refunded. With no paid time left, access ends now and the status becomes
   * EXPIRED. NOT idempotent: run it in the same transaction that marks the
   * payment reversed, so a refund can only remove one period.
   */
  async revokeLatestPeriod(tx: DbTx, subscriptionId: string, now: Date) {
    const id = parseUuid(subscriptionId);
    const sub = await tx.orm.public.subscriptions.first({ id });

    if (!sub) {
      return null;
    }

    const period = withoutLatestPeriod(sub, now);
    if (!period) {
      return sub;
    }

    return tx.orm.public.subscriptions.where({ id }).update({
      startDate: period.start,
      endDate: period.end,
      ...(period.expired ? { status: "EXPIRED" as const } : {}),
    });
  }

  /** Marks a subscription cancelled; it keeps access until endDate. */
  async cancel(subscriptionId: string, at: Date = new Date()) {
    return withEntity(Entity.Subscription, () =>
      this.prisma.entities.subscriptions
        .where({ id: parseUuid(subscriptionId) })
        .update({ cancelledAt: at }),
    );
  }
}
