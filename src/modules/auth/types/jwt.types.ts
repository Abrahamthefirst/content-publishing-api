import { USER_ROLE } from "../../users/types/user.types";
import {
  SubscriptionStatus,
  SubscriptionTier,
} from "../../subscription/utils/subscription.utils";
export type AuthJWT = {
  id: string;
  email: string;
  account_type: USER_ROLE;
  sub_tier?: SubscriptionTier;
  sub_status?: SubscriptionStatus;
};
