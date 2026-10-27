import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { IS_PUBLIC_KEY } from "../../../decorators/auth.decorator";
import { ForbiddenException } from "@nestjs/common";
import crypto from "crypto";

@Injectable()
export class PaystackGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private paystackIPS: string[] = [
      "52.31.139.75",
      "52.49.173.169",
      "52.214.14.220",
    ],
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();

    const clientIp = request.ip || request.socket.remoteAddress;

    const isAllowed = this.paystackIPS.includes(clientIp);

    if (!isAllowed) {
      throw new ForbiddenException(`Access denied for IP: ${clientIp}`);
    }

    const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY!;

    const hash = crypto
      .createHmac("sha512", paystackSecretKey)
      .update(request.body)
      .digest("hex");

    if (request.headers["x-paystack-signature"] !== hash) {
      throw new ForbiddenException(``);
    }

    return true;
  }
}
