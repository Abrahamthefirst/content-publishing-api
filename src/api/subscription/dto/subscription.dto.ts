import { ApiProperty } from "@nestjs/swagger";
import { IsIn, IsEmail } from "class-validator";
import {
  SUBSCRIPTION_TIER_LIST,
  type SubscriptionTier,
} from "../../../modules/subscription/utils/subscription.utils";

export class CreateSubscriptionReqDto {
  @ApiProperty({ example: "jane@example.com" })
  @IsEmail()
  email: string;

  @ApiProperty({ enum: SUBSCRIPTION_TIER_LIST, example: "PRO" })
  @IsIn(SUBSCRIPTION_TIER_LIST)
  tier: SubscriptionTier;
}
