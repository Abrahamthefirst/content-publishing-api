import { Injectable } from "@nestjs/common";
import { type CanActivate, type ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { USER_ROLE } from "../../users/types/user.types";
import { ROLES_KEY } from "../../../decorators/role.decorator";
import type { AuthJWT } from "../../auth/types/jwt.types";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<USER_ROLE[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!requiredRoles) return true;

    const { user } = context.switchToHttp().getRequest<{ user?: AuthJWT }>();
    return requiredRoles.some((role) => user?.account_type === role);
  }
}
