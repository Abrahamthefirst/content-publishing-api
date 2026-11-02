import { Injectable, Logger } from "@nestjs/common";
import { SUBSCRIPTION_AMOUNT_MAPPING } from "./utils/subscription.utils";
import { SubscriptionTier } from "./utils/subscription.utils";
import { PaystackService } from "../payment/gateway/paystack.service";
import { PrismaService } from "../../prisma.service";
import { parseUuid } from "../../utils/uuid";
@Injectable()
export class SubscriptionService {
  constructor(
    private payment: PaystackService,
    private prisma: PrismaService,
  ) {}
  private logger = new Logger(SubscriptionService.name);

  async subscribe(
    userId: string,
    input: { tier: SubscriptionTier; email: string },
  ) {
    const paymentReference = this.payment.generatePaymentReference(
      "SUB_REF",
      userId,
    );
    const amount = this.getSubscriptionAmount(input.tier);

    const sub = await this.prisma.db.transaction(async (tx) => {
      const sub = await tx.orm.public.subscriptions.create({
        tier: input.tier,
        userId: parseUuid(userId),
      });

      await tx.orm.public.payments.create({
        subscriptionId: sub.id,
        userId: sub.userId,
        reference: paymentReference,
        amount,
        currency: "NGN",
        status: "pending",
      });

      return sub;
    });

    try {
      const res = await this.payment.initializeTransaction({
        amount,
        email: input.email,
        currency: "NGN",
        reference: paymentReference,
        metadata: { user_id: userId },
      });
      return { subscription: sub, payment: res.data };
    } catch (err) {
      throw err;
    }

  }

  getSubscriptionAmount(tier: SubscriptionTier): number {
    return SUBSCRIPTION_AMOUNT_MAPPING[tier];
  }
}
