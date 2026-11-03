// Must match the user_role enum in src/prisma/contract.ts.
export enum USER_ROLE {
  USER = "USER",
  ADMIN = "ADMIN",
  AUTHOR = "AUTHOR",
}

export const USER_ROLE_LIST = Object.values(USER_ROLE);
