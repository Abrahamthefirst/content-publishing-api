import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsEmail,
  IsUrl,
  IsOptional,
  Matches,
  IsString,
  MaxLength,
} from "class-validator";

export class InitalizePayementReqDto {
  @ApiProperty({ example: "jane@example.com" })
  @IsEmail()
  email: string;

  @ApiProperty({ example: "jane@example.com" })
  // I need to come back here and make it an enum
  @IsString()
  purpose: string;


  @ApiPropertyOptional({ example: "https://app.example.com/payment/callback" })
  @IsUrl()
  @IsOptional()
  callback_url?: string;
}

export class UpdatePayoutDetailsReqBody {
  @ApiProperty({ example: "058", description: "The bank's code" })
  @Matches(/^\d{3,6}$/, { message: "bankCode must be a valid bank code" })
  bankCode: string;

  @ApiProperty({
    example: "0123456789",
    description: "10-digit account number",
  })
  @Matches(/^\d{10}$/, { message: "accountNumber must be 10 digits" })
  accountNumber: string;
}

export class ListBanksReqQuery {
  @ApiPropertyOptional({
    example: "access",
    description: "Only banks whose name contains this text (case-insensitive)",
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class GetPaymentByReferenceParams {
  @ApiProperty({ example: "SUB_REF_9f2c1a7b3e4d5f60_0193..." })
  @Matches(/^[A-Za-z0-9_.=-]{1,100}$/, { message: "reference is not valid" })
  reference: string;
}
