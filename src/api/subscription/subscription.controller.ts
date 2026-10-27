import { Body, Controller, Logger, Post, Req, Res } from "@nestjs/common";
import { Public } from "../../decorators/auth.decorator";
import type { Response, Request, response } from "express";
import { PaystackService } from "../../modules/payment/gateway/paystack.service";
import { AuthGuard } from "../../modules/permission/guards/auth.guard";
import { JwtService } from "@nestjs/jwt";

@Controller("subscriptions")
export class SubscriptionController {
  constructor(
    private paystack: PaystackService,
    private jwtService: JwtService,
    private authGuard: AuthGuard,
  ) {}

  private logger = new Logger(SubscriptionController.name);

  @Post("")
  @Public()
  async subscribe(@Req() req: Request, @Res() res: Response) {
    const event = req.body;

    //  we could later update the user status to be a paid user or something and had some tiering
    // this should be indepmotent
    console.log("Request body for paystack webhook ", req.body);
    res.send(200);
  }
}
