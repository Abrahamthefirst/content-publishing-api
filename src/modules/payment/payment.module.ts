import { Module } from "@nestjs/common";
import { PaystackService } from "./gateway/paystack.service";
import { PaymentController } from "../../api/payment/payment.controller";
import { HttpClientModule } from "@nestjs/http-client";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { AuthGuard } from "../permission/guards/auth.guard";
import { JwtModule } from "@nestjs/jwt";

@Module({
  imports: [
    JwtModule,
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
  providers: [PaystackService, AuthGuard],
  controllers: [PaymentController],
  exports: [PaystackService],
})
export class PaymentModule {}
