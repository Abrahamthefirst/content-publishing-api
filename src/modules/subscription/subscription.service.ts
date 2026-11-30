import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  SUBSCRIPTION_AMOUNT_MAPPING,
  SubscriptionStatus,
} from "./utils/subscription.utils";
import { SubscriptionTier } from "./utils/subscription.utils";
import { decideSubscribeAction } from "./utils/subscription-lifecycle";
import { PaystackService } from "../payment/gateway/paystack.service";
import { PrismaService } from "../../prisma.service";
import { parseUuid } from "../../utils/uuid";
import { UserRepository } from "../repositories/user.repository";
import {
  SubscriptionRepository,
  type SubscriptionFilter,
} from "../repositories/subscription.respository";
import type { PaystackInitializeTransactionRes } from "../payment/types/payment.types";
import { IPaymentService } from "../payment/ipayment.service";

@Injectable()
export class SubscriptionService {
  constructor(
    private payment: IPaymentService,
    private readonly userRepo: UserRepository,
    private readonly subscriptionRepo: SubscriptionRepository,
    private prisma: PrismaService,
  ) {}
  private logger = new Logger(SubscriptionService.name);

  /**
   * Starts checkout for a tier. With a current subscription on the same tier
   * this is a renewal: the payment is attached to that subscription and, once
   * paid, adds the next period. Without one, a new PENDING subscription is
   * created. Tier changes wait until the current subscription expires.
   */
  async subscribe(userId: string, input: { tier: SubscriptionTier }) {
    const user = await this.userRepo.getById(userId);

    if (!user) {
      throw new NotFoundException("user not found");
    }

    const current = await this.subscriptionRepo.getCurrentSubscription(userId);
    const decision = decideSubscribeAction(current, input.tier);

    if (decision.action === "reject") {
      const until = decision.endDate.toISOString();
      throw new ConflictException(
        decision.reason === "DOWNGRADE_WHILE_ACTIVE"
          ? `You can't downgrade from ${decision.currentTier} until it expires on ${until}`
          : `You can't change from ${decision.currentTier} until it expires on ${until}`,
      );
    }

    const paymentReference = this.payment.generatePaymentReference(
      "SUB_REF",
      userId,
    );
    const amount = this.getSubscriptionAmount(input.tier);

    const sub = await this.prisma.db.transaction(async (tx) => {
      const sub =
        decision.action === "renew"
          ? current!
          : await tx.orm.public.subscriptions.create({
              tier: input.tier,
              userId: parseUuid(userId),
            });

      await tx.orm.public.payments.create({
        subscriptionId: sub.id,
        userId: sub.userId,
        purpose: "subscription",
        reference: paymentReference,
        amount,
        currency: "NGN",
        status: "pending",
      });

      return sub;
    });

    const res =
      await this.payment.initializeTransaction<PaystackInitializeTransactionRes>(
        user.id,
        {
          amount,
          email: user.email,
          currency: "NGN",
          reference: paymentReference,
          metadata: { user_id: userId, subscription_id: sub.id },
        },
        {
          "type": "paystack",
          "purpose": "subscription",
          "dedupe": true
        }
      );
    return {
      subscription: sub,
      renewal: decision.action === "renew",
      payment: res.data,
    };
  }

  /**
   * Cancels the current subscription. Access continues until endDate; with
   * manual renewal, cancelling just records that the user won't renew.
   * Calling it again is a no-op.
   */
  async cancel(userId: string) {
    const current = await this.subscriptionRepo.getCurrentSubscription(userId);

    if (!current) {
      throw new NotFoundException("no active subscription");
    }
    if (current.cancelledAt) {
      return current;
    }
    return this.subscriptionRepo.cancel(current.id);
  }

  async getUserSubscriptions(
    userId: string,
    filter: SubscriptionFilter & { userId: string },
  ) {
    return this.subscriptionRepo.getSubscriptions(filter);
  }

  async getSubscriptions(filter: SubscriptionFilter & { userId: string }) {
    return this.subscriptionRepo.getSubscriptions(filter);
  }
  getSubscriptionAmount(tier: SubscriptionTier): number {
    return SUBSCRIPTION_AMOUNT_MAPPING[tier];
  }
}
