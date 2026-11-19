import { SetMetadata } from "@nestjs/common";
import { SUBSCRIPTION_TIER } from "../modules/subscription/types/subscription.types";

export const SUBSCRIPTION_TIERS_KEY = "sub_tier";
export const Subscriptions = (...roles:  SUBSCRIPTION_TIER[]) => SetMetadata(SUBSCRIPTION_TIERS_KEY, roles);
