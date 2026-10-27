import { Injectable, Logger } from "@nestjs/common";
import { HttpClient, InjectHttpClient } from "@nestjs/http-client";
import { SUBSCRIPTION_AMOUNT_MAPPING } from "./utils/subscription.utils";
import { SubscriptionTier } from "./utils/subscription.utils";
import { PaystackService } from "../payment/gateway/paystack.service";
@Injectable()
export class SubscriptionService {
  constructor(
    @InjectHttpClient("paystack") private http: HttpClient,
    private payment: PaystackService,
  ) {}
  private logger = new Logger(SubscriptionService.name);

  async subscribe(
    userId: string,
    input: { tier: SubscriptionTier; email: string },
  ) {
    const amount = this.getSubscriptionAmount(input.tier);

    this.payment.initializeTransaction({
      amount,
      email: input.email,
      currency: "NGN",
      reference: this.payment.generatePaystackReference("SUB_REF", userId),
      metadata: {
        user_id: userId,
      },
    });
  }

  getSubscriptionAmount(tier: SubscriptionTier): number {
    return SUBSCRIPTION_AMOUNT_MAPPING[tier];
  }
}
