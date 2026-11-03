import { ApiProperty } from "@nestjs/swagger";
import { IsEmail } from "class-validator";

export class DeleteUserReqQueryDTO {
  @ApiProperty({ example: "jane@example.com", description: "Email of the user to delete" })
  @IsEmail()
  email: string;
}
