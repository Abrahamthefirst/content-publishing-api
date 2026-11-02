import { Body, Controller, Logger, Post, Req, Res, UseGuards } from "@nestjs/common";
import { Public } from "../../decorators/auth.decorator";
import type { Response, Request, response } from "express";
import { PaystackService } from "../../modules/payment/gateway/paystack.service";
import { AuthGuard } from "../../modules/permission/guards/auth.guard";
import { InitalizePayementReqDto } from "./dto/payment.dto";
import { JwtService } from "@nestjs/jwt";
import { UnauthorizedException } from "@nestjs/common";
import { IPaymentService } from "../../modules/payment/ipayment.service";
import { AuthJWT } from "../../modules/auth/types/jwt.types";
import { PaystackGuard } from "../../modules/permission/guards/paystack.ip-whitelist.guard";

@Controller("payments")
export class PaymentController {
  constructor(
    private payment: IPaymentService,
    private jwtService: JwtService,
    private authGuard: AuthGuard,
  ) {}

  private logger = new Logger(PaymentController.name);

  // this has to be indempotent
  @Post("paystack/webhook/url")
  @Public()
  @UseGuards(PaystackGuard)
  async paystackWebhook(@Req() req: Request, @Res() res: Response) {
    const event = req.body;

    console.log("Paystack webhook event", event , "\n\n\n")

    // await this.payment.updatePaymentByReference()
   
    res.send(200);
  }

  @Post("paystack/initalize")
  @Public()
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

    const res = await this.payment.initializeTransaction({
      email: dto.email,
      amount: 5000 * 100,
      callback_url: dto.callback_url ?? dto.callback_url,
      reference: this.payment.generatePaymentReference("SUB_REF", payload.id),
      metadata: {
        user_id: payload.id,
      },
    });
    return res;
  }
}
