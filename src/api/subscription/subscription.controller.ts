import { Body, Controller, Logger, Post, Req, Res } from "@nestjs/common";
import type { Response } from "express";
import type { AuthRequest } from "../../modules/auth/types/auth.types";
import { AuthGuard } from "../../modules/permission/guards/auth.guard";
import { SubscriptionService } from "../../modules/subscription/subscription.service";
import { JwtService } from "@nestjs/jwt";
import { CreateSubscriptionReqDto } from "./dto/subscription.dto";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";

@ApiTags("subscriptions")
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: "Missing or invalid access token" })
@Controller("subscriptions")
export class SubscriptionController {
  constructor(
    private subscription: SubscriptionService,
    private jwtService: JwtService,
    private authGuard: AuthGuard,
  ) {}

  private logger = new Logger(SubscriptionController.name);

  @Post("")
  @ApiOperation({ summary: "Subscribe the current user to a tier" })
  @ApiCreatedResponse({ description: "Subscription created" })
  async subscribe(
    @Req() req: AuthRequest,
    @Res() res: Response,
    @Body() dto: CreateSubscriptionReqDto,
  ) {
    const subscription = await this.subscription.subscribe(req.user.id, dto);

   return {message: "subscription succuessfull", data: subscription, statusCode: 200}
  }
}
