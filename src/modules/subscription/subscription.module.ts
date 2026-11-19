import { Module } from "@nestjs/common";
import { SubscriptionController } from "../../api/subscription/subscription.controller";
import { PaymentModule } from "../payment/payment.module";
import { RepositoryModule } from "../repositories/repository.module";
import { SubscriptionService } from "./subscription.service";

@Module({
  imports: [PaymentModule, RepositoryModule],
  providers: [SubscriptionService],
  controllers: [SubscriptionController],
})
export class SubscriptionModule {}
