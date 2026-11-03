import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEmail, IsUrl, IsOptional } from "class-validator";

export class InitalizePayementReqDto {
  @ApiProperty({ example: "jane@example.com" })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ example: "https://app.example.com/payment/callback" })
  @IsUrl()
  @IsOptional()
  callback_url?: string;
}
