import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { HttpResponseError } from "@nestjs/http-client";
import { PaystackService } from "./gateway/paystack.service";
import { PayoutAccountRepository } from "../repositories/payout-account.repository";
import type { AuthJWT } from "../auth/types/jwt.types";

export type PayoutDetails = {
  bankName: string;
  accountName: string | null;
  /** Masked, e.g. "******6789". */
  accountNumber: string;
};

/** A bank users can pick for payouts. `code` is what PUT payout-details takes as bankCode. */
export type Bank = { name: string; code: string };

const BANKS_TTL_MS = 24 * 60 * 60 * 1000;
/** Safety stop for cursor pagination (100 banks a page). */
const MAX_BANK_PAGES = 20;


export function filterBanks(banks: readonly Bank[], search?: string): Bank[] {
  const needle = normalize(search ?? "");
  if (!needle) return [...banks];
  return banks.filter((bank) => normalize(bank.name).includes(needle));
}

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function maskAccountNumber(last4: string): string {
  return `******${last4}`;
}

@Injectable()
export class PayoutService {
  constructor(
    private paystack: PaystackService,
    private payoutAccounts: PayoutAccountRepository,
  ) {}

  private readonly logger = new Logger(PayoutService.name);
  private banksCache: { banks: Bank[]; expiresAt: number } | null = null;


  async searchBanks(search?: string): Promise<Bank[]> {
    return filterBanks(await this.listBanks(), search);
  }

  async listBanks(now: number = Date.now()): Promise<Bank[]> {
    if (this.banksCache && this.banksCache.expiresAt > now) {
      return this.banksCache.banks;
    }

    try {
      const banks: Bank[] = [];
      let next: string | undefined;
      for (let page = 0; page < MAX_BANK_PAGES; page++) {
        const res = await this.paystack.listBanks({ next });
        for (const bank of res.data.data) {
          if (bank.active && !bank.is_deleted && bank.type === "nuban") {
            banks.push({ name: bank.name, code: bank.code });
          }
        }
        next = res.data.meta?.next ?? undefined;
        if (!next) break;
      }
      banks.sort((a, b) => a.name.localeCompare(b.name));

      this.banksCache = { banks, expiresAt: now + BANKS_TTL_MS };
      return banks;
    } catch (error) {
      if (this.banksCache) {
        this.logger.warn("payout.banks.stale_served");
        return this.banksCache.banks;
      }
      this.logger.error("payout.banks.failed");
      throw new ServiceUnavailableException(
        "We couldn't load the list of banks right now. Please try again.",
      );
    }
  }

  /**
   * Sets (or replaces) where the user's payouts are sent. The bank account is
   * registered with Paystack as a transfer recipient; only the recipient code
   * and display details are stored here.
   */
  async updatePayoutDetails(
    user: AuthJWT,
    input: { bankCode: string; accountNumber: string },
  ): Promise<PayoutDetails> {
    let recipient;
    try {
      const res = await this.paystack.createTransferRecipient({
        name: user.email,
        account_number: input.accountNumber,
        bank_code: input.bankCode,
        metadata: { user_id: user.id },
      });
      recipient = res.data.data;
    } catch (error) {
      // Paystack rejects accounts it can't resolve with a 4xx. Its message is
      // not passed on, so provider details don't leak to the client.
      if (error instanceof HttpResponseError && error.status >= 400 && error.status < 500) {
        this.logger.warn("payout.recipient.rejected", { userId: user.id, status: error.status });
        throw new BadRequestException(
          "We couldn't verify that bank account. Check the bank and account number.",
        );
      }
      this.logger.error("payout.recipient.failed", { userId: user.id });
      throw new ServiceUnavailableException(
        "We couldn't save your payout details right now. Please try again.",
      );
    }

    const saved = await this.payoutAccounts.upsertForUser(user.id, {
      recipientCode: recipient.recipient_code,
      bankCode: input.bankCode,
      bankName: recipient.details.bank_name,
      accountName: recipient.details.account_name,
      accountNumberLast4: input.accountNumber.slice(-4),
    });

    return toPayoutDetails(saved);
  }

  /** The user's payout details, or null if they haven't set any. */
  async getPayoutDetails(user: AuthJWT): Promise<PayoutDetails | null> {
    const account = await this.payoutAccounts.getByUserId(user.id);
    return account ? toPayoutDetails(account) : null;
  }
}

function toPayoutDetails(account: {
  bankName: string;
  accountName: string | null;
  accountNumberLast4: string;
}): PayoutDetails {
  return {
    bankName: account.bankName,
    accountName: account.accountName,
    accountNumber: maskAccountNumber(account.accountNumberLast4),
  };
}
