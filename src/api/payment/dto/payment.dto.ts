import { IsIn, IsString, IsEmail, IsUrl, IsOptional } from "class-validator";

export class InitalizePayementReqDto {
  @IsEmail()
  email: string;

  @IsUrl()
  @IsOptional()
  callback_url?: string;
}
