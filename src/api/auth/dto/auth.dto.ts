import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsString, IsEmail, IsUrl, IsOptional } from "class-validator";
import {
  USER_ROLE,
  USER_ROLE_LIST,
} from "../../../modules/users/types/user.types";

export class LoginReqBodyDTO {
  @ApiProperty({ example: "jane@example.com" })
  @IsEmail()
  email: string;

  @ApiProperty({ example: "Passw0rd!", format: "password" })
  @IsString()
  password: string;
}

export class SignupReqBodyDTO {
  @ApiProperty({ example: "jane@example.com" })
  @IsEmail()
  email: string;

  @ApiProperty({ example: "Passw0rd!", format: "password" })
  @IsString()
  password: string;

  @ApiProperty({ example: "jane" })
  @IsString()
  username: string;

  @ApiProperty({ enum: USER_ROLE_LIST, example: USER_ROLE.USER })
  @IsIn(USER_ROLE_LIST)
  account_type: USER_ROLE;
}

export class UpdateUserReqBodyDTO {
  @ApiProperty({ example: "jane" })
  @IsString()
  username: string;

  @ApiProperty({ enum: USER_ROLE_LIST, example: USER_ROLE.USER })
  @IsIn(USER_ROLE_LIST)
  account_type: USER_ROLE;
}
