import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma.service";
import { parseUuid } from "../../utils/uuid";

export type PayoutAccountInput = {
  recipientCode: string;
  bankCode: string;
  bankName: string;
  accountName: string | null;
  accountNumberLast4: string;
};

@Injectable()
export class PayoutAccountRepository {
  constructor(private prisma: PrismaService) {}

  /** Creates the user's payout account, or replaces the one they had. */
  async upsertForUser(userId: string, input: PayoutAccountInput) {
    const id = parseUuid(userId);
    return this.prisma.entities.payout_accounts.upsert({
      create: { userId: id, ...input },
      update: input,
      conflictOn: { userId: id },
    });
  }

  async getByUserId(userId: string) {
    return this.prisma.entities.payout_accounts.first({
      userId: parseUuid(userId),
    });
  }
}
