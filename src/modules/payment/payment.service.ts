import { Injectable, Logger } from "@nestjs/common";
import { IPaymentService } from "./ipayment.service";
import type {
  ChargeOutcome,
  PaystackInitializeTransactionResData,
  PaystackEventOutcome,
  PaystackMetadata,
  PaystackVerifyTransactionRes,
  PaystackVerifyTransactionResData,
  PaystackWebhookEvent,
  RefundOutcome,
} from "./types/payment.types";
import { HttpResponse } from "@nestjs/http-client";
import { PaymentRepository } from "../repositories/payment.repository";
import { PaystackService } from "./gateway/paystack.service";
import { SubscriptionRepository } from "../repositories/subscription.respository";
import { PrismaService, type DbTx } from "../../prisma.service";

const CHECKOUT_DEDUPE_WINDOW_MS = 30 * 60 * 1000;

/**
 * The reference of the transaction an event is about, or null. Refund
 * events name it differently from charge events, so the refund-specific
 * fields are checked first (a refund's own `reference`, if present, is not
 * the transaction's).
 */
export function transactionReferenceOf(
  event: PaystackWebhookEvent,
): string | null {
  const data = event.data;
  const candidates = [
    data?.transaction_reference,
    data?.transaction?.reference,
    data?.reference,
  ];
  for (const value of candidates) {
    if (typeof value === "string" && value.length > 0) return value;
  }
  return null;
}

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
    userId: string,
    input: {
      email: string;
      amount: number;
      currency?: string;
      reference?: string;
      callback_url?: string;
      metadata?: PaystackMetadata;
    },
    cfg: {
      type: "paystack";
      purpose?: "subscription" | "unknown";
      dedupe: boolean;
    } = { type: "paystack", dedupe: true },
  ): Promise<
    HttpResponse<{
      data: PaystackInitializeTransactionResData;
    }>
  > {
    let response: HttpResponse<{
      data: PaystackInitializeTransactionResData;
    }>;
    if (cfg.dedupe) {
      const payment = await this.findPaymentForUser(userId, {
        createdAt: { from: new Date(Date.now() - CHECKOUT_DEDUPE_WINDOW_MS) },
        purpose: cfg.purpose,
        status: "pending",
      });
      if (payment && !payment?.authorization_url) {
        await this.updatePaymentStatusById(payment?.id!, "abandoned");
      }

      if(payment.amount !== input.amount && payment.purpose == cfg.purpose){
        await this.updatePaymentStatusById(payment?.id!, "abandoned");

      }
    }

    switch (cfg.type) {
      case "paystack":
        response = (await this.gateway.initializeTransaction(
          userId,
          input,
        )) as typeof response;
        break;

      default:
        response = (await this.gateway.initializeTransaction(
          userId,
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

  async handlePaystackEvent(
    event: PaystackWebhookEvent,
  ): Promise<PaystackEventOutcome> {
    const reference = transactionReferenceOf(event);
    let outcome: PaystackEventOutcome;

    switch (event.event) {
      case "charge.success":
        outcome = reference
          ? await this.handleChargeSuccess(reference)
          : "IGNORED_EVENT";
        break;

      // Full refund: the payment is reversed and its paid period removed.
      case "refund.processed":
        outcome = reference
          ? await this.handleRefundProcessed(reference)
          : "IGNORED_EVENT";
        break;

      // Refund still in flight or failed: access is unchanged until
      // refund.processed arrives.
      case "refund.pending":
      case "refund.processing":
      case "refund.failed":
        outcome = "LOGGED";
        break;

      // A customer is contesting a charge with their bank. Nothing changes
      // automatically: someone has to respond in the Paystack dashboard
      // before the deadline, or the money is lost.
      case "charge.dispute.create":
      case "charge.dispute.remind":
        this.logger.error(
          `paystack ${event.event} ${reference ?? "-"}: respond in the Paystack dashboard`,
        );
        outcome = "LOGGED";
        break;

      case "charge.dispute.resolve":
        outcome = "LOGGED";
        break;

      // Payout records don't exist yet, so there is nothing to update.
      case "transfer.success":
      case "transfer.failed":
      case "transfer.reversed":
        this.logger.warn(
          `paystack ${event.event} ${reference ?? "-"}: payouts are not implemented yet`,
        );
        outcome = "LOGGED";
        break;

      default:
        outcome = "IGNORED_EVENT";
        break;
    }

    // Only the event name and reference are logged: the body holds customer
    // details (email, card info).
    this.logger.log(`paystack ${event.event} ${reference ?? "-"}: ${outcome}`);
    return outcome;
  }

  private async handleChargeSuccess(reference: string) {
    const verified = await this.fetchVerifiedTransaction(reference);
    return this.prisma.db.transaction((tx) =>
      this.applyVerifiedCharge(tx, verified),
    );
  }

  private async handleRefundProcessed(reference: string) {
    const verified = await this.fetchVerifiedTransaction(reference);
    return this.prisma.db.transaction((tx) =>
      this.applyVerifiedRefund(tx, verified, new Date()),
    );
  }

  private async fetchVerifiedTransaction(reference: string) {
    const res = await this.gateway.verifyTransactionByReference(reference);
    return (res.data as PaystackVerifyTransactionRes).data;
  }

  /**
   * Records a Paystack-verified full refund: the payment becomes reversed
   * and, if it had been applied, its subscription loses the period it bought.
   * At most once per payment reference.
   *
   * Only a transaction Paystack reports as "reversed" counts. A partial
   * refund leaves the transaction "success", so it changes nothing here.
   */
  async applyVerifiedRefund(
    tx: DbTx,
    verified: Pick<PaystackVerifyTransactionResData, "reference" | "status">,
    now: Date,
  ): Promise<RefundOutcome> {
    if (verified.status !== "reversed") {
      return "NOT_REVERSED";
    }

    const payment = await tx.orm.public.payments
      .where({ reference: verified.reference })
      .first();
    if (!payment) {
      return "UNKNOWN_REFERENCE";
    }

    // A payment refunded before its charge.success was processed never
    // added a period, so there is none to remove.
    const periodWasApplied = payment.status === "success";

    const updated = await this.paymentRepository.markReversedIfNotAlready(
      tx,
      verified.reference,
    );
    if (!updated) {
      return "ALREADY_PROCESSED";
    }

    if (periodWasApplied && payment.subscriptionId) {
      await this.subscriptionRepository.revokeLatestPeriod(
        tx,
        payment.subscriptionId,
        now,
      );
    }
    return "APPLIED";
  }

  async applyVerifiedCharge(
    tx: DbTx,
    verified: Pick<
      PaystackVerifyTransactionResData,
      | "reference"
      | "status"
      | "amount"
      | "currency"
      | "paid_at"
      | "channel"
      | "fees"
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
      {
        paidAt,
        channel: verified.channel ?? null,

        gatewayFees: verified.fees ?? null,
      },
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
