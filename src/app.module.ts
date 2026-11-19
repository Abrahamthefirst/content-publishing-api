import { Module } from "@nestjs/common";
import { AppController } from "./app.controller";

import { ConfigModule } from "@nestjs/config";
import { AuthModule } from "./modules/auth/auth.module";
import { APP_GUARD } from "@nestjs/core";
import { AuthGuard } from "./modules/permission/guards/auth.guard";
import { ArticleModule } from "./modules/article/article.module";
import { LoggerModule } from "nestjs-pino";
import { randomUUID } from "crypto";
import { PaymentModule } from "./modules/payment/payment.module";
import { UserModule } from "./modules/users/user.module";
import { SubscriptionModule } from "./modules/subscription/subscription.module";
import { MetricsModule } from "./modules/metrics/metrics.module";
import { trace } from "@opentelemetry/api";

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        genReqId: (req) => req.headers["x-request-id"] ?? randomUUID(),
        // `mixin` runs on EVERY log call and merges its return value into the
        // log object. trace.getActiveSpan() reads OTel's AsyncLocalStorage, so
        // any log emitted inside a request picks up that request's trace id
        // with no plumbing through function arguments.
        //
        // trace_id / span_id are the conventional field names (Grafana, Datadog
        // and friends auto-link on them). Do not rename them.
        mixin() {
          const span = trace.getActiveSpan();
          if (!span) return {};
          const { traceId, spanId, traceFlags } = span.spanContext();
          return {
            trace_id: traceId,
            span_id: spanId,
            trace_sampled: (traceFlags & 1) === 1,
          };
        },
        level: process.env.NODE_ENV == "production" ? "info" : "debug",
        redact: {
          paths: [
            "req.headers.authorization",
            "req.headers.cookie",
            "res.headers['set-cookie']",
          ],
          censor: "[REDACTED]",
        },
        transport:
          process.env.NODE_ENV !== "production"
            ? { target: "pino-pretty", options: { singleLine: true } }
            : undefined,
      },
    }),
    ConfigModule.forRoot({ isGlobal: true }),
    AuthModule,
    ArticleModule,
    PaymentModule,
    UserModule,
    SubscriptionModule,
    MetricsModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
  controllers: [AppController],
})
export class AppModule {}
