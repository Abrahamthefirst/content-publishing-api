import { Module } from "@nestjs/common";
import { NovuModule } from "./novu";
import { Public } from "../../decorators/auth.decorator";
import { NotificationService } from "./notification.service";
import { articleReviewedWorkflow } from "./workflows/article-reviewed.workflow";

/**
 * Serves Novu's bridge endpoint at /api/novu (the global "api" prefix is added
 * to apiPath). It is @Public so the JWT guard lets Novu through; Novu's own
 * HMAC signature, checked with NOVU_SECRET_KEY, is what protects it.
 */
@Module({
  imports: [
    NovuModule.register({
      apiPath: "/novu",
      workflows: [articleReviewedWorkflow],
      controllerDecorators: [Public()],
    }),
  ],
  providers: [NotificationService],
  exports: [NotificationService],
})
export class NotificationModule {}
