import { Module } from "@nestjs/common";
import { IPaymentService } from "./ipayment.service";
import { PaystackService } from "./gateway/paystack.service";
import { PaymentController } from "../../api/payment/payment.controller";
import { HttpClientModule } from "@nestjs/http-client";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { AuthGuard } from "../permission/guards/auth.guard";
import { JwtModule } from "@nestjs/jwt";
import { RepositoryModule } from "../repositories/repository.module";
import { PaymentService } from "./payment.service";
import { PayoutService } from "./payout.service";

@Module({
  imports: [
    JwtModule,
    RepositoryModule,
    HttpClientModule.registerAsync({
      name: "paystack",
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        headers: {
          authorization: `Bearer ${config.getOrThrow<string>("PAYSTACK_SECRET_KEY")}`,
        },
      }),
    }),
  ],
  providers: [
    AuthGuard,
    PaystackService,
    PayoutService,
    { provide: IPaymentService, useClass: PaymentService },
  ],
  controllers: [PaymentController],
  exports: [PaystackService, IPaymentService],
})
export class PaymentModule {}
