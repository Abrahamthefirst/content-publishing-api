import { Injectable, Logger } from "@nestjs/common";
import { IPaymentService } from "./ipayment.service";
import type {
  ChargeOutcome,
  PaystackInitializeTransactionResData,
  PaystackMetadata,
  PaystackVerifyTransactionRes,
  PaystackVerifyTransactionResData,
  PaystackWebhookEvent,
} from "./types/payment.types";
import { HttpResponse } from "@nestjs/http-client";
import { PaymentRepository } from "../repositories/payment.repository";
import { PaystackService } from "./gateway/paystack.service";
import { SubscriptionRepository } from "../repositories/subscription.respository";
import { PrismaService, type DbTx } from "../../prisma.service";

@Injectable()
export class PaymentService extends IPaymentService {
  constructor(
    private gateway: PaystackService,
    paymentRepository: PaymentRepository,
    private subscriptionRepository: SubscriptionRepository,
    private prisma: PrismaService,
  ) {
    super(paymentRepository);
  }
  private logger = new Logger(PaymentService.name);

  async initializeTransaction(
    input: {
      email: string;
      amount: number;
      currency?: string;
      reference?: string;
      callback_url?: string;
      metadata?: PaystackMetadata;
    },
    cfg: { type: string } = { type: "paystack" },
  ) {
    let response: HttpResponse<{
      data: PaystackInitializeTransactionResData;
    }>;

    switch (cfg.type) {
      case "paystack":
        response = (await this.gateway.initializeTransaction(
          input,
        )) as typeof response;
        break;

      default:
        response = (await this.gateway.initializeTransaction(
          input,
        )) as typeof response;

        break;
    }

    return response;
  }

  async verifyTransactionByReference(
    reference: string,
    cfg: { type: string } = { type: "paystack" },
  ) {
    switch (cfg.type) {
      case "paystack":
        break;

      default:
        break;
    }
    const response = await this.gateway.verifyTransactionByReference(reference);

    return response;
  }
  generatePaymentReference(prefix: string = "SUB_REF", suffix: string): string {
    return this.gateway.generatePaymentReference(prefix, suffix);
  }

  /**
   * Webhook entry point. The body is only a hint: the transaction is
   * re-fetched from Paystack's verify API before anything is applied, so a
   * forged webhook can't activate a subscription. Safe to receive the same
   * event more than once.
   */
  async handlePaystackEvent(event: PaystackWebhookEvent): Promise<ChargeOutcome> {
    const reference = event.data?.reference;
    if (event.event !== "charge.success" || typeof reference !== "string") {
      return "IGNORED_EVENT";
    }

    const res = await this.gateway.verifyTransactionByReference(reference);
    const verified = (res.data as PaystackVerifyTransactionRes).data;

    const outcome = await this.prisma.db.transaction((tx) =>
      this.applyVerifiedCharge(tx, verified),
    );
    this.logger.log(`paystack charge ${reference}: ${outcome}`);
    return outcome;
  }

  /**
   * Records a Paystack-verified charge and extends its subscription, at most
   * once per payment reference. Takes a transaction so both writes commit
   * together.
   */
  async applyVerifiedCharge(
    tx: DbTx,
    verified: Pick<
      PaystackVerifyTransactionResData,
      "reference" | "status" | "amount" | "currency" | "paid_at" | "channel"
    >,
  ): Promise<ChargeOutcome> {
    if (verified.status !== "success") {
      return "NOT_SUCCESSFUL";
    }

    const payment = await tx.orm.public.payments
      .where({ reference: verified.reference })
      .first();
    if (!payment) {
      return "UNKNOWN_REFERENCE";
    }

    // Paystack's amount can exceed ours when fees are passed to the customer,
    // but never be lower for a legitimate payment.
    if (
      verified.currency !== payment.currency ||
      verified.amount < payment.amount
    ) {
      this.logger.error(
        `paystack charge ${verified.reference}: expected ${payment.amount} ${payment.currency}, got ${verified.amount} ${verified.currency}`,
      );
      return "AMOUNT_MISMATCH";
    }

    const paidAt = verified.paid_at ? new Date(verified.paid_at) : new Date();
    const updated = await this.paymentRepository.markSuccessIfNotAlready(
      tx,
      verified.reference,
      { paidAt, channel: verified.channel ?? null },
    );
    if (!updated) {
      return "ALREADY_PROCESSED";
    }

    if (payment.subscriptionId) {
      await this.subscriptionRepository.applyPaidPeriod(
        tx,
        payment.subscriptionId,
        paidAt,
      );
    }
    return "APPLIED";
  }
}
