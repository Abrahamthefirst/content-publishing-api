import type {
  PaystackEventOutcome,
  PaystackTransactionStatus,
  PaystackWebhookEvent,
} from "./types/payment.types";
import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import type { AuthJWT } from "../auth/types/jwt.types";
import { USER_ROLE } from "../users/types/user.types";
import { PaystackInitializeTransactionResData } from "./types/payment.types";
import { HttpResponse } from "@nestjs/http-client";
import {
  PaymentRepository,
  type PaymentFilter,
} from "../repositories/payment.repository";

@Injectable()
export abstract class IPaymentService {
  constructor(protected paymentRepository: PaymentRepository) {}

  abstract initializeTransaction<T>(
    userId: string,
    input: {
      email: string;
      amount: number;
      currency?: string;
      reference?: string;
      callback_url?: string;
      metadata?: any;
    },
    cfg: {
      purpose?: "subscription" | "unknown";
      dedupe: boolean,
      type: "paystack";
    },
  ): Promise<HttpResponse<{ data: PaystackInitializeTransactionResData }>>;
  abstract verifyTransactionByReference<T>(
    reference: string,
  ): Promise<HttpResponse<unknown>>;
  abstract generatePaymentReference(prefix: string, suffix: string): string;
  abstract handlePaystackEvent(
    event: PaystackWebhookEvent,
  ): Promise<PaystackEventOutcome>;

  async updatePaymentByReference(
    reference: string,
    input: {
      currency: string;
      status: PaystackTransactionStatus;
      amount: number;
      reference: string;
      paidAt: string;
      channel: string;
    },
  ) {
    try {
      const payment = await this.paymentRepository.updatePaymentByReference(
        reference,
        input,
      );
      return payment;
    } catch (error) {
      throw error;
    }
  }

  /**
   * A payment the user may see: their own, or any payment for an admin.
   * Anyone else gets "not found", so references can't be probed.
   */
  async getPaymentForUser(
    user: AuthJWT,
    reference: string,
  ): Promise<PaymentView> {
    const payment =
      await this.paymentRepository.getPaymentByReference(reference);
    const isAdmin = user.account_type === USER_ROLE.ADMIN;
    if (!payment || (!isAdmin && String(payment.userId) !== user.id)) {
      throw new NotFoundException("Payment not found");
    }
    return toPaymentView(payment, { includeFees: isAdmin });
  }

  /** Sets a payment's status by id. Throws "not found" if no payment has that id. */
  async updatePaymentStatusById(
    id: string,
    status: PaystackTransactionStatus,
  ) {
    const payment = await this.paymentRepository.updateStatusById(id, status);
    if (!payment) {
      throw new NotFoundException("Payment not found");
    }
    return payment;
  }

  async findPaymentForUser(
    userId: string,
    filter: Omit<PaymentFilter, "userId">,
  ): Promise<PaymentView> {
    const payment = await this.paymentRepository.findPayment({
      ...filter,
      userId,
    });

  
    if (!payment) {
      throw new NotFoundException("Payment not found");
    }
    return toPaymentView(payment, { includeFees: false });
  }
}

/** What the API returns for a payment. Gateway fees are business data, shown to admins only. */
export type PaymentView = {
  id: string;
  userId: string;
  reference: string;
  subscriptionId: string | null;
  authorization_url: string | null;
  access_code: string | null;
  amount: number;
  currency: string;
  purpose: string;
  status: string;
  channel: string | null;
  paidAt: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  gatewayFees?: number | null;
};

export function toPaymentView(
  payment: {
    id: unknown;
    userId: unknown;
    reference: string;
    subscriptionId: unknown;
    authorization_url: string | null;
    access_code: string | null;
    amount: number;
    currency: string;
    purpose: string;
    status: string;
    channel: string | null;
    paidAt: Date | string | null;
    createdAt: Date | string;
    updatedAt: Date | string;
    gatewayFees: number | null;
  },
  options: { includeFees: boolean },
): PaymentView {
  return {
    id: String(payment.id),
    userId: String(payment.userId),
    reference: payment.reference,
    subscriptionId:
      payment.subscriptionId == null ? null : String(payment.subscriptionId),
    authorization_url: payment.authorization_url,
    access_code: payment.access_code,
    amount: payment.amount,
    currency: payment.currency,
    purpose: payment.purpose,
    status: payment.status,
    channel: payment.channel,
    paidAt: payment.paidAt,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
    ...(options.includeFees ? { gatewayFees: payment.gatewayFees } : {}),
  };
}
