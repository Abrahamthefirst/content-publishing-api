import { Injectable, Logger } from "@nestjs/common";
import { HttpClient, InjectHttpClient } from "@nestjs/http-client";
import { PaystackService } from "./gateway/paystack.service";
import { PaystackInitializeTransactionResData } from "./types/payment.types";
import { PaystackMetadata } from "./types/payment.types";
import { HttpResponse } from "@nestjs/http-client";
import crypto from "crypto";
@Injectable()
export class PaymentService {
  constructor(
    @InjectHttpClient("paystack") private http: HttpClient,
    private paystack: PaystackService,
  ) {}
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
    let response:  HttpResponse<{
        data: PaystackInitializeTransactionResData;
      }>;

    switch (cfg.type) {
      case "paystack":
        response = await this.paystack.initializeTransaction(input);
        break;

      default:
        response = await this.paystack.initializeTransaction(input);

        break;
    }

    return response;
  }

  //   async verifyTransactionByReference(
  //     reference: string,
  //     cfg: { type: string } = { type: "paystack" },
  //   ) {

  //     switch (cfg.type) {
  //         case "paystack":

  //             break;

  //         default:
  //             break;
  //     }
  //     const response = await this.http.get(
  //       `https://api.paystack.co/transaction/verify/${reference}`,
  //     );

  //     return response;
  //   }
  generatePaymentReference(prefix: string = "SUB_REF", suffix: string): string {
    const randomBytes = crypto.randomBytes(8).toString("hex");

    return `${prefix}_${randomBytes}`;
  }
}
