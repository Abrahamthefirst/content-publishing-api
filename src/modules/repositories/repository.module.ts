import { Module } from "@nestjs/common";
import { UserRepository } from "./user.repository";
import { ArticleRepository } from "./article.repository";
import { PrismaService } from "../../prisma.service";
import { EventRepository } from "./event.repository";
import { PaymentRepository } from "./payment.repository";
import { SubscriptionRepository } from "./subscription.respository";
import { ArticleViewRepository } from "./article-view.repository";
import { SavedRepository } from "./saved.repository";
import { ResponseRepository } from "./response.repository";
import { PayoutAccountRepository } from "./payout-account.repository";

@Module({
  providers: [
    PrismaService,
    ArticleRepository,
    UserRepository,
    EventRepository,
    PaymentRepository,
    SubscriptionRepository,
    ArticleViewRepository,
    SavedRepository,
    ResponseRepository,
    PayoutAccountRepository,
  ],
  exports: [
    PrismaService,
    ArticleRepository,
    UserRepository,
    EventRepository,
    PaymentRepository,
    SubscriptionRepository,
    ArticleViewRepository,
    SavedRepository,
    ResponseRepository,
    PayoutAccountRepository,
  ],
})
export class RepositoryModule {}
