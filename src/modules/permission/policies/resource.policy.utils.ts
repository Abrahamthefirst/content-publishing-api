import { SCOPE } from "./resource.policy";
import { USER_ROLE } from "../../user/types/user.types";
import {
  RESOURCE_POLICY,
  CRUD_ACTIONS,
  SCOPE_RANK,
  RESOURCE,
} from "./resource.policy";

export function hasScope(granted: SCOPE, requried: SCOPE): boolean {
  return SCOPE_RANK[granted] >= SCOPE_RANK[requried];
}

export function authorize(
  role: USER_ROLE,
  resource: RESOURCE,
  action: CRUD_ACTIONS,
  ownership: { actorId: string; ownerId: string } | null,
): boolean {
  if (!isActionAllowed(role, resource, action)) return false;

  const scope = getPolicyScope(role, resource, action);
  if (!scope) return true;

  if (!ownership) {
    return true;
  }

  if (hasScope(scope, "ALL")) return true;
  return hasScope(scope, "OWN") && ownership.ownerId === ownership.actorId;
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
