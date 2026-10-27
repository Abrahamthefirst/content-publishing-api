import { SCOPE } from "./resource.policy";
import { USER_ROLE } from "../../users/types/user.types";
import {
  RESOURCE_POLICY,
  CRUD_ACTIONS,
  SCOPE_RANK,
  RESOURCE,
} from "./resource.policy";
import { Logger } from "@nestjs/common";

const logger = new Logger("AuthorizationPolicy");

export function hasScope(granted: SCOPE, requried: SCOPE): boolean {
  return SCOPE_RANK[granted] >= SCOPE_RANK[requried];
}

export function authorize(
  role: USER_ROLE,
  resource: RESOURCE,
  action: CRUD_ACTIONS,
  ownership: { actorId: string; ownerId: string } | null,
): boolean {
  if (!isActionAllowed(role, resource, action)) {
    logger.warn("authorize.denied", {
      reason: "no_matching_rule",
      role,
      resource,
      action,
    });
    return false;
  }

  const scope = getPolicyScope(role, resource, action);
  if (!scope) {
    logger.debug("authorize.allowed", {
      reason: "unscoped_action",
      role,
      resource,
      action,
    });
    return true;
  }

  if (hasScope(scope, "ALL")) {
    logger.debug("authorize.allowed", {
      reason: "scope_all",
      role,
      resource,
      action,
    });
    return true;
  }

  if (hasScope(scope, "ALL")) {
    logger.debug("authorize.allowed", {
      reason: "scope_all",
      role,
      resource,
      action,
    });
    return true;
  }

  if (!ownership) {
    logger.error("authorize.misconfigured", {
      reason: "missing_ownership_context",
      role,
      resource,
      action,
    });
    throw new Error(
      "authorize() called on a scoped action without ownership context",
    );
  }
  if (hasScope(scope, "OWN") && ownership.ownerId === ownership.actorId) {
    logger.debug("authorize.allowed", {
      reason: "scope_own_match",
      role,
      resource,
      action,
      actorId: ownership.actorId,
    });
    return true;
  }

  logger.warn("authorize.denied", {
    reason: "ownership_mismatch",
    role,
    resource,
    action,
    actorId: ownership.actorId,
    ownerId: ownership.ownerId,
  });
  return false;
}

export function getPolicyScope(
  role: USER_ROLE,
  resource: RESOURCE,
  action: CRUD_ACTIONS,
): SCOPE | undefined {
  const rule = RESOURCE_POLICY.find(
    (r) => r.role === role && r.resource === resource && r.action === action,
  );
  return rule?.scope;
}

export function isActionAllowed(
  role: USER_ROLE,
  resource: RESOURCE,
  action: CRUD_ACTIONS,
): boolean {
  return RESOURCE_POLICY.some(
    (r) => r.role === role && r.resource === resource && r.action === action,
  );
}
