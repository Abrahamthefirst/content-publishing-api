import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsBooleanString,
  IsIn,
  IsISO8601,
  IsNumberString,
  IsOptional,
} from "class-validator";
import {
  SUBSCRIPTION_STATUS_LIST,
  SUBSCRIPTION_TIER_LIST,
  type SubscriptionStatus,
  type SubscriptionTier,
} from "../../../modules/subscription/utils/subscription.utils";

export class CreateSubscriptionReqDto {


  @ApiProperty({ enum: SUBSCRIPTION_TIER_LIST, example: "PRO" })
  @IsIn(SUBSCRIPTION_TIER_LIST)
  tier: SubscriptionTier;
}

// Query params arrive as strings (ValidationPipe has no `transform`), so
// numbers/booleans are validated as strings and parsed in the controller.
export class GetSubscriptionsReqQuery {
  @ApiPropertyOptional({ enum: SUBSCRIPTION_STATUS_LIST })
  @IsOptional()
  @IsIn(SUBSCRIPTION_STATUS_LIST)
  status?: SubscriptionStatus;

  @ApiPropertyOptional({ enum: SUBSCRIPTION_TIER_LIST })
  @IsOptional()
  @IsIn(SUBSCRIPTION_TIER_LIST)
  tier?: SubscriptionTier;

  @ApiPropertyOptional({
    enum: ["true", "false"],
    description:
      "true: only subscriptions granting access now (ACTIVE and endDate in the future). false: only those that don't.",
  })
  @IsOptional()
  @IsBooleanString()
  active?: string;

  @ApiPropertyOptional({ format: "date-time", description: "createdAt >= from" })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({ format: "date-time", description: "createdAt < to" })
  @IsOptional()
  @IsISO8601()
  to?: string;

  @ApiPropertyOptional({ enum: ["asc", "desc"], default: "desc", description: "Sort by createdAt" })
  @IsOptional()
  @IsIn(["asc", "desc"])
  order?: "asc" | "desc";

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @IsNumberString({ no_symbols: true })
  limit?: string;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @IsNumberString({ no_symbols: true })
  offset?: string;
}

// Response shapes — documentation only, not used for validation.

export class SubscriptionResDto {
  @ApiProperty({ format: "uuid", example: "01a1a316-697c-756f-9772-c5b4a07d4f4d" })
  id: string;

  @ApiProperty({ format: "uuid" })
  userId: string;

  @ApiProperty({ enum: SUBSCRIPTION_TIER_LIST, example: "PRO" })
  tier: SubscriptionTier;

  @ApiProperty({ enum: SUBSCRIPTION_STATUS_LIST, example: "PENDING" })
  status: SubscriptionStatus;

  @ApiProperty({ type: String, format: "date-time", nullable: true, example: null })
  billingAnchor: string | null;

  @ApiProperty({ type: String, format: "date-time", nullable: true, example: null })
  startDate: string | null;

  @ApiProperty({
    type: String,
    format: "date-time",
    nullable: true,
    example: null,
    description: "Exclusive: access ends at this instant",
  })
  endDate: string | null;

  @ApiProperty({ type: String, format: "date-time", nullable: true, example: null })
  cancelledAt: string | null;

  @ApiProperty({ format: "date-time" })
  createdAt: string;

  @ApiProperty({ format: "date-time" })
  updatedAt: string;
}

export class PaystackCheckoutDto {
  @ApiProperty({
    example: "https://checkout.paystack.com/0peioxfhpn",
    description: "Redirect the user here to pay",
  })
  authorization_url: string;

  @ApiProperty({ example: "0peioxfhpn" })
  access_code: string;

  @ApiProperty({ example: "SUB_REF_9f2c1a7d3b4e5f60_01a1a316-697c-756f-9772-c5b4a07d4f4d" })
  reference: string;
}

export class PaystackInitializeResDto {
  @ApiProperty({ example: true })
  status: boolean;

  @ApiProperty({ example: "Authorization URL created" })
  message: string;

  @ApiProperty({ type: PaystackCheckoutDto })
  data: PaystackCheckoutDto;
}

export class SubscribeResDataDto {
  @ApiProperty({ type: SubscriptionResDto })
  subscription: SubscriptionResDto;

  @ApiProperty({
    type: PaystackInitializeResDto,
    description: "Paystack's /transaction/initialize response, passed through",
  })
  payment: PaystackInitializeResDto;
}

export class SubscribeResDto {
  @ApiProperty({ example: "subscription succuessfull" })
  message: string;

  @ApiProperty({ type: SubscribeResDataDto })
  data: SubscribeResDataDto;

  @ApiProperty({ example: 200 })
  statusCode: number;
}
