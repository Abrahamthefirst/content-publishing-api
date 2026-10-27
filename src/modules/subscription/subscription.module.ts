import { Module } from "@nestjs/common";
import { SubscriptionController } from "../../api/subscription/subscription.controller";
import { PaymentModule } from "../payment/payment.module";
import { AuthGuard } from "../permission/guards/auth.guard";
import { JwtModule } from "@nestjs/jwt";

@Module({
  imports: [JwtModule, PaymentModule],
  providers: [AuthGuard],
  controllers: [SubscriptionController],
  exports: [],
})
export class SubscriptionModule {}
