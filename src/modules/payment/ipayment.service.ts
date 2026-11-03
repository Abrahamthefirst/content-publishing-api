import type { PaystackTransactionStatus } from "./types/payment.types";
import { Injectable, Logger } from "@nestjs/common";
import { PaystackInitializeTransactionResData } from "./types/payment.types";
import { HttpResponse } from "@nestjs/http-client";
import { PaymentRepository } from "../repositories/payment.repository";

@Injectable()
export abstract class IPaymentService {
  constructor(protected paymentRepository: PaymentRepository) {}

  abstract initializeTransaction<T>(input: {
    email: string;
    amount: number;
    currency?: string;
    reference?: string;
    callback_url?: string;
    metadata?: any;
  }): Promise<HttpResponse<{ data: PaystackInitializeTransactionResData }>>;
  abstract verifyTransactionByReference<T>(
    reference: string,
  ): Promise<HttpResponse<unknown>>;
  abstract generatePaymentReference(prefix: string, suffix: string): string;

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
}
