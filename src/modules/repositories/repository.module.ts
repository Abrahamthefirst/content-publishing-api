import { Module } from "@nestjs/common";
import { UserRepository } from "./user.repository";
import { ArticleRepository } from "./article.repository";
import { PrismaService } from "../../prisma.service";
import { EventRepository } from "./event.repository";
import { PaymentRepository } from "./payment.repository";

@Module({
  providers: [
    PrismaService,
    ArticleRepository,
    UserRepository,
    EventRepository,
    PaymentRepository,
  ],
  exports: [
    PrismaService,
    ArticleRepository,
    UserRepository,
    EventRepository,
    PaymentRepository,
  ],
})
export class RepositoryModule {}
