import { IsIn, IsString, IsEmail, IsUrl, IsOptional } from "class-validator";

export class CreateSubscriptionReqDto {
  @IsEmail()
  email: string;

  @IsUrl()
  @IsIn(["STARTER" , "PRO" , "ELITE"])
  tier: "STARTER" | "PRO" | "ELITE";
}
