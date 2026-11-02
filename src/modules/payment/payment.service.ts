import { Injectable, Logger } from "@nestjs/common";
import { IPaymentService } from "./ipayment.service";
import { PaystackInitializeTransactionResData } from "./types/payment.types";
import { PaystackMetadata } from "./types/payment.types";
import { HttpResponse } from "@nestjs/http-client";
import { PaymentRepository } from "../repositories/payment.repository";
import { PaystackService } from "./gateway/paystack.service";

@Injectable()
export class PaymentService extends IPaymentService {
  constructor(
    private gateway: PaystackService,
    paymentRepository: PaymentRepository,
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
}
