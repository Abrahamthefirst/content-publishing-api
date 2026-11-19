import { USER_ROLE } from "../../users/types/user.types";
import { ForbiddenException } from "@nestjs/common";

export type CRUD_ACTIONS = "CREATE" | "READ" | "UPDATE" | "DELETE";
export type RESOURCE = "ARTICLE" | "ARTICLE_METRICS";
export type SCOPE = "OWN" | "ALL";

interface PolicyRule {
  role: USER_ROLE;
  resource: RESOURCE;
  action: CRUD_ACTIONS;
  scope?: SCOPE;
}

export const RESOURCE_POLICY: PolicyRule[] = [
  {
    role: USER_ROLE.ADMIN,
    resource: "ARTICLE",
    action: "CREATE",
  },
  {
    role: USER_ROLE.ADMIN,
    resource: "ARTICLE",
    action: "READ",
    scope: "ALL",
  },
  {
    role: USER_ROLE.ADMIN,
    resource: "ARTICLE",
    action: "UPDATE",
    scope: "ALL",
  },
  {
    role: USER_ROLE.ADMIN,
    resource: "ARTICLE",
    action: "DELETE",
    scope: "ALL",
  },
  {
    role: USER_ROLE.AUTHOR,
    resource: "ARTICLE",
    action: "CREATE",
  },
  {
    role: USER_ROLE.AUTHOR,
    resource: "ARTICLE",
    action: "READ",
    scope: "ALL",
  },
  {
    role: USER_ROLE.AUTHOR,
    resource: "ARTICLE",
    action: "UPDATE",
    scope: "OWN",
  },
  {
    role: USER_ROLE.AUTHOR,
    resource: "ARTICLE",
    action: "DELETE",
    scope: "OWN",
  },

  {
    role: USER_ROLE.USER,
    resource: "ARTICLE",
    action: "READ",
    scope: "ALL",
  },

  // Readers can see articles but not their views or earnings.
  {
    role: USER_ROLE.ADMIN,
    resource: "ARTICLE_METRICS",
    action: "READ",
    scope: "ALL",
  },
  {
    role: USER_ROLE.AUTHOR,
    resource: "ARTICLE_METRICS",
    action: "READ",
    scope: "OWN",
  },
];

export const SCOPE_RANK: Record<SCOPE, number> = { OWN: 1, ALL: 2 };
