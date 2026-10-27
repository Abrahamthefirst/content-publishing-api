import { Injectable, Logger } from "@nestjs/common";
import { HttpClient, InjectHttpClient } from "@nestjs/http-client";
import { PaystackInitializeTransactionResData } from "../types/payment.types";
import { PaystackMetadata } from "../types/payment.types";
import crypto from "crypto";
@Injectable()
export class PaystackService {
  constructor(@InjectHttpClient("paystack") private http: HttpClient) {}
  private logger = new Logger(PaystackService.name);

  async initializeTransaction(input: {
    email: string;
    amount: number;
    currency?: string;
    reference?: string;
    callback_url?: string;
    metadata?: PaystackMetadata;
  }) {
    const response = await this.http.post<{
      data: PaystackInitializeTransactionResData;
    }>("https://api.paystack.co/transaction/initialize", {
      json: { ...input },
    });

    return response;
  }

  async verifyTransactionByReference(reference: string) {
    const response = await this.http.get(
      `https://api.paystack.co/transaction/verify/${reference}`,
    );

    return response;
  }
  generatePaystackReference(
    prefix: string = "SUB_REF",
    suffix: string,
  ): string {
    const randomBytes = crypto.randomBytes(8).toString("hex");

    return `${prefix}_${randomBytes}`;
  }
}
