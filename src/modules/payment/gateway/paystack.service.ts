import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { HttpClient, InjectHttpClient } from "@nestjs/http-client";
import { PaystackInitializeTransactionResData } from "../types/payment.types";
import {
  PaystackMetadata,
  PaystackCreateSubaccountInput,
  PaystackCreateSubaccountRes,
  PaystackSplitBearer,
  PaystackCreateTransferRecipientInput,
  PaystackCreateTransferRecipientRes,
  PaystackInitiateTransferInput,
  PaystackInitiateTransferRes,
  PaystackListBanksRes,
} from "../types/payment.types";
import { createHmac, timingSafeEqual } from "crypto";

import crypto from "crypto";
@Injectable()
export class PaystackService {
  constructor(@InjectHttpClient("paystack") private http: HttpClient) {}
  private logger = new Logger(PaystackService.name);

  async initializeTransaction<T>(
    userId: string,
    input: {
      email: string;
      amount: number;
      currency?: string;
      reference?: string;
      callback_url?: string;
      metadata?: PaystackMetadata;
      /**
       * Split this payment with a subaccount (its `subaccount_code`). Paystack
       * settles the subaccount's share straight to its bank account.
       */
      subaccount?: string;
      /** Flat amount (same unit as `amount`) the main account keeps; overrides the subaccount's percentage_charge. */
      transaction_charge?: number;
      /** Who pays Paystack's fee. Defaults to "account" (the main account). */
      bearer?: PaystackSplitBearer;
    },
  ) {
    const response = await this.http.post<T>(
      "https://api.paystack.co/transaction/initialize",
      {
        json: { ...input },
      },
    );

    return response;
  }

  async verifyTransactionByReference(reference: string) {
    const response = await this.http.get(
      `https://api.paystack.co/transaction/verify/${reference}`,
    );

    return response;
  }

  verifyPaystackWebhook(signature: string, body: any) {
    if (!signature) return false;
    const expected = createHmac("sha512", process.env.PAYSTACK_SECRET_KEY!)
      .update(body)
      .digest("hex");
    const provided = Buffer.from(signature as string, "utf-8");
    const computed = Buffer.from(expected, "utf-8");

    return (
      provided.length !== computed.length &&
      provided.length === computed.length &&
      timingSafeEqual(provided, computed)
    );
  }
  /**
   * Creates a Paystack subaccount so payments can be split with it. Keep the
   * returned `data.subaccount_code`; it is what transactions reference.
   */
  async createSubaccount(input: PaystackCreateSubaccountInput) {
    const { metadata, ...rest } = input;

    return this.http.post<PaystackCreateSubaccountRes>(
      "https://api.paystack.co/subaccount",
      {
        json: {
          ...rest,
          // Paystack expects metadata as a stringified JSON object.
          ...(metadata ? { metadata: JSON.stringify(metadata) } : {}),
        },
      },
    );
  }

  /**
   * Registers a bank account as a transfer recipient. Store the returned
   * `data.recipient_code`; transfers are sent to it.
   */
  async createTransferRecipient(input: PaystackCreateTransferRecipientInput) {
    return this.http.post<PaystackCreateTransferRecipientRes>(
      "https://api.paystack.co/transferrecipient",
      { json: { type: "nuban", currency: "NGN", ...input } },
    );
  }

  /**
   * Sends money from the Paystack balance to a recipient. Paystack queues it;
   * the outcome arrives as a transfer.success / transfer.failed /
   * transfer.reversed webhook. Retry with the SAME reference, never a new one,
   * or the recipient can be paid twice.
   */
  async initiateTransfer(input: PaystackInitiateTransferInput) {
    return this.http.post<PaystackInitiateTransferRes>(
      "https://api.paystack.co/transfer",
      { json: { source: "balance", ...input } },
    );
  }

  /** One page of banks (cursor pagination; pass the previous page's meta.next). */
  async listBanks(
    input: { country?: string; currency?: string; next?: string } = {},
  ) {
    return this.http.get<PaystackListBanksRes>("https://api.paystack.co/bank", {
      query: {
        country: input.country ?? "nigeria",
        currency: input.currency ?? "NGN",
        use_cursor: true,
        perPage: 100,
        ...(input.next ? { next: input.next } : {}),
      },
    });
  }

  generatePaymentReference(prefix: string = "SUB_REF", suffix: string): string {
    const randomBytes = crypto.randomBytes(8).toString("hex");

    return `${prefix}_${randomBytes}_${suffix}`;
  }
}
