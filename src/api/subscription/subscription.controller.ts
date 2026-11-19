import {
  Body,
  Controller,
  Get,
  HttpCode,
  Logger,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { AuthRequest } from "../../modules/auth/types/auth.types";
import { SubscriptionService } from "../../modules/subscription/subscription.service";
import {
  CreateSubscriptionReqDto,
  GetSubscriptionsReqQuery,
  SubscribeResDto,
  SubscriptionResDto,
} from "./dto/subscription.dto";
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { RolesGuard } from "../../modules/permission/guards/roles.guard";
import { Roles } from "../../decorators/role.decorator";
import { USER_ROLE } from "../../modules/users/types/user.types";

@ApiTags("subscriptions")
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: "Missing or invalid access token" })
@Controller("subscriptions")
export class SubscriptionController {
  constructor(private subscriptionService: SubscriptionService) {}

  private logger = new Logger(SubscriptionController.name);

  @Post("")
  @ApiOperation({
    summary: "Subscribe, or renew the current subscription",
    description: [
      "Starts a Paystack checkout (NGN) for the chosen tier. Redirect the user to",
      "`data.payment.data.authorization_url` to pay.",
      "",
      "- No current subscription: creates a `PENDING` subscription; it becomes `ACTIVE` for one month once paid.",
      "- Current subscription on the same tier: a renewal (`data.renewal: true`); once paid it adds the next month after the current `endDate`.",
      "- Current subscription on a different tier: `409`. Tier changes must wait until it expires.",
      "",
      "Prices (kobo): STARTER 1,000,000 · PRO 2,500,000 · ELITE 5,000,000.",
    ].join("\n"),
  })
  @ApiCreatedResponse({
    description: "Subscription created; pay via the Paystack URL",
    type: SubscribeResDto,
  })
  @ApiBadRequestResponse({ description: "Unknown tier" })
  @ApiConflictResponse({
    description: "Tier change while a subscription is current",
  })
  async subscribe(
    @Req() req: AuthRequest,
    @Body() dto: CreateSubscriptionReqDto,
  ) {
    const subscription = await this.subscriptionService.subscribe(
      req.user.id,
      dto,
    );

    return {
      message: "subscription succuessfull",
      data: subscription,
      statusCode: 200,
    };
  }

  @Post("me/cancel")
  @HttpCode(200)
  @ApiOperation({
    summary: "Cancel the current subscription",
    description:
      "Sets `cancelledAt`. Access continues until `endDate`, and status stays `ACTIVE` until then. Repeat calls are no-ops; paying a renewal clears the cancellation.",
  })
  @ApiOkResponse({
    description: "Cancelled subscription",
    type: SubscriptionResDto,
  })
  @ApiNotFoundResponse({ description: "No current subscription" })
  async cancel(@Req() req: AuthRequest) {
    const subscription = await this.subscriptionService.cancel(req.user.id);

    return {
      message: "subscription cancelled",
      data: subscription,
      statusCode: 200,
    };
  }

  @Get("")
  @ApiOperation({
    summary: "List the current user's subscriptions",
    description:
      "Newest first by default. All filters are optional and combine with AND.",
  })
  @ApiOkResponse({
    description: "Matching subscriptions",
    type: [SubscriptionResDto],
  })
  @ApiBadRequestResponse({ description: "Invalid filter value" })
  @UseGuards(RolesGuard)
  @Roles(USER_ROLE.ADMIN)
  async getSubscriptions(
    @Req() req: AuthRequest,
    @Query() query: GetSubscriptionsReqQuery,
  ) {
    const limit = Math.min(Math.max(Number(query.limit ?? 20), 1), 100);
    const subscriptions = await this.subscriptionService.getUserSubscriptions(
      req.user.id,
      {
        userId: req.user.id,
        status: query.status,
        tier: query.tier,
        active:
          query.active === undefined ? undefined : query.active === "true",
        from: query.from ? new Date(query.from) : undefined,
        to: query.to ? new Date(query.to) : undefined,
        order: query.order,
        limit,
        offset: Number(query.offset ?? 0),
      },
    );

    return {
      message: "subscriptions fetched",
      data: subscriptions,
      statusCode: 200,
    };
  }

  @Get("me")
  @ApiOperation({
    summary: "List the current user's subscriptions",
    description:
      "Newest first by default. All filters are optional and combine with AND.",
  })
  @ApiOkResponse({
    description: "Matching subscriptions",
    type: [SubscriptionResDto],
  })
  @ApiBadRequestResponse({ description: "Invalid filter value" })
  async getUserSubscriptions(
    @Req() req: AuthRequest,
    @Query() query: GetSubscriptionsReqQuery,
  ) {
    const limit = Math.min(Math.max(Number(query.limit ?? 20), 1), 100);
    const subscriptions = await this.subscriptionService.getUserSubscriptions(
      req.user.id,
      {
        userId: req.user.id,
        status: query.status,
        tier: query.tier,
        active:
          query.active === undefined ? undefined : query.active === "true",
        from: query.from ? new Date(query.from) : undefined,
        to: query.to ? new Date(query.to) : undefined,
        order: query.order,
        limit,
        offset: Number(query.offset ?? 0),
      },
    );

    return {
      message: "subscriptions fetched",
      data: subscriptions,
      statusCode: 200,
    };
  }
}
