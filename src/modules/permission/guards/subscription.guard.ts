import { Injectable } from "@nestjs/common";
import { type CanActivate, type ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { SUBSCRIPTION_TIER } from "../../subscription/types/subscription.types";
import { SUBSCRIPTION_TIERS_KEY } from "../../../decorators/subscription.decorator";
import type { AuthJWT } from "../../auth/types/jwt.types";

@Injectable()
export class SubscriptonGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredTiers = this.reflector.getAllAndOverride<SUBSCRIPTION_TIER[]>(
      SUBSCRIPTION_TIERS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredTiers) return true;

    const { user } = context.switchToHttp().getRequest<{ user?: AuthJWT }>();

    if (user?.sub_status !== "ACTIVE"){
      return false
    }
    return requiredTiers.some((tier) => user?.sub_tier === tier);
  }
}
