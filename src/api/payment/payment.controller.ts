import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { Public } from "../../decorators/auth.decorator";
import type { Request } from "express";
import type { PaystackWebhookEvent } from "../../modules/payment/types/payment.types";
import { PaystackService } from "../../modules/payment/gateway/paystack.service";
import { AuthGuard } from "../../modules/permission/guards/auth.guard";
import {
  GetPaymentByReferenceParams,
  InitalizePayementReqDto,
  ListBanksReqQuery,
  UpdatePayoutDetailsReqBody,
} from "./dto/payment.dto";
import { PayoutService } from "../../modules/payment/payout.service";
import type { AuthRequest } from "../../modules/auth/types/auth.types";
import { JwtService } from "@nestjs/jwt";
import { UnauthorizedException } from "@nestjs/common";
import { IPaymentService } from "../../modules/payment/ipayment.service";
import { AuthJWT } from "../../modules/auth/types/jwt.types";
import { PaystackGuard } from "../../modules/permission/guards/paystack.ip-whitelist.guard";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiBadRequestResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { createHmac, timingSafeEqual } from "crypto";

@ApiTags("payments")
@Controller("payments")
export class PaymentController {
  constructor(
    private payment: IPaymentService,
    private paystackService: PaystackService,
    private jwtService: JwtService,
    private authGuard: AuthGuard,
    private payouts: PayoutService,
  ) {}

  private logger = new Logger(PaymentController.name);

  // Idempotent: repeat deliveries of the same charge are no-ops. If processing
  // throws, the error response makes Paystack retry later, which is safe.
  @Post("paystack/webhook/url")
  @Public()
  @UseGuards(PaystackGuard)
  @HttpCode(200)
  @ApiOperation({
    summary: "Paystack webhook receiver",
    description:
      "Called by Paystack. On `charge.success` the transaction is re-verified with Paystack, the payment is marked successful, and its subscription is activated or extended by one month.",
  })
  @ApiOkResponse({ description: "Event acknowledged" })
  async paystackWebhook(
    @Body() event: PaystackWebhookEvent,
    @Req() req: Request,
    @Req() res: Response,
  ) {
    const signature = req.headers["x-paystack-signature"];

    if (
      this.paystackService.verifyPaystackWebhook(signature as string, req.body)
    ) {
      throw new BadRequestException("Invalid webhook signature");
    }

    await this.payment.handlePaystackEvent(event);
    return { received: true };
  }

  @Post("paystack/initalize")
  @Public()
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Start a Paystack transaction for the current user",
  })
  @ApiCreatedResponse({
    description: "Paystack initialization response (contains the checkout URL)",
  })
  @ApiUnauthorizedResponse({ description: "Missing or invalid access token" })
  async paymentInitalize(
    @Req() request: Request,
    @Body() dto: InitalizePayementReqDto,
  ) {
    const token = this.authGuard.extractTokenFromHeader(request);
    if (!token) {
      throw new UnauthorizedException();
    }
    let payload;
    try {
      payload = (await this.jwtService.verifyAsync(token)) as AuthJWT;
    } catch {
      throw new UnauthorizedException();
    }

    const res = await this.payment.initializeTransaction(
      payload.id,
      {
        email: dto.email,
        amount: 5000 * 100,
        callback_url: dto.callback_url ?? dto.callback_url,
        reference: this.payment.generatePaymentReference("SUB_REF", payload.id),
        metadata: {
          user_id: payload.id,
        },
      },
      { type: "paystack", dedupe: true },
    );

    return res;
  }

  @Get("banks")
  @ApiBearerAuth()
  @ApiOperation({
    summary: "List banks that can receive payouts, optionally searched by name",
  })
  @ApiOkResponse({
    description:
      "`{ name, code }` per bank in `data`, sorted by name; use `code` as bankCode",
  })
  @ApiUnauthorizedResponse({ description: "Missing or invalid access token" })
  async listBanks(@Query() query: ListBanksReqQuery) {
    const banks = await this.payouts.searchBanks(query.search);
    return { message: "", data: banks, status_code: "" };
  }

  @Get("payout-details")
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Get the bank account the current user's payouts go to",
  })
  @ApiOkResponse({
    description:
      "Bank name, account name and masked account number in `data`; null if none set",
  })
  @ApiUnauthorizedResponse({ description: "Missing or invalid access token" })
  async getPayoutDetails(@Req() req: AuthRequest) {
    const details = await this.payouts.getPayoutDetails(req.user);
    return { message: "", data: details, status_code: 200 };
  }

  @Put("payout-details")
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Set or change the bank account the current user's payouts go to",
  })
  @ApiOkResponse({
    description: "Saved details (account number masked) in `data`",
  })
  @ApiBadRequestResponse({
    description: "The bank account couldn't be verified",
  })
  @ApiUnauthorizedResponse({ description: "Missing or invalid access token" })
  async updatePayoutDetails(
    @Req() req: AuthRequest,
    @Body() body: UpdatePayoutDetailsReqBody,
  ) {
    const details = await this.payouts.updatePayoutDetails(req.user, body);
    return {
      message: "Payout details updated",
      data: details,
      status_code: 200,
    };
  }

  // Declared last so the fixed routes above ("banks", "payout-details") match first.
  @Get(":reference")
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      "Get one of the current user's payments by its reference (admins: any payment)",
  })
  @ApiOkResponse({
    description:
      "The payment in `data`; `gatewayFees` is included for admins only",
  })
  @ApiNotFoundResponse({
    description: "No such payment, or it belongs to someone else",
  })
  @ApiUnauthorizedResponse({ description: "Missing or invalid access token" })
  async getPaymentByReference(
    @Req() req: AuthRequest,
    @Param() params: GetPaymentByReferenceParams,
  ) {
    const payment = await this.payment.getPaymentForUser(
      req.user,
      params.reference,
    );
    return { message: "", data: payment, status_code: "" };
  }
}
