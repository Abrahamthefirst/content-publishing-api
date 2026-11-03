import { Controller, Delete, Query, UseGuards } from "@nestjs/common";
import { UserService } from "../../modules/users/user.service";
import { RolesGuard } from "../../modules/permission/guards/roles.guard";
import { Roles } from "../../decorators/role.decorator";
import { USER_ROLE } from "../../modules/users/types/user.types";
import { DeleteUserReqQueryDTO } from "./dto/admin.dto";
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";

@ApiTags("admin")
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: "Missing or invalid access token" })
@ApiForbiddenResponse({ description: "Caller is not an ADMIN" })
@Controller("admin")
@UseGuards(RolesGuard)
@Roles(USER_ROLE.ADMIN)
export class AdminController {
  constructor(private userService: UserService) {}

  @Delete("users")
  @ApiOperation({
    summary: "Delete a user and all their data by email",
    description:
      "Deletes the user; their articles, subscriptions, payments and events are removed by DB cascade. Events they resolved for others are kept with resolvedById set to null.",
  })
  @ApiOkResponse({
    description: "User deleted",
    schema: {
      example: {
        message: "User data deleted",
        data: { user: { id: "01a1a2d4-cc95-72f7-bd04-083021fb156c", email: "jane@example.com" } },
        status_code: "",
      },
    },
  })
  @ApiNotFoundResponse({ description: "No user with that email" })
  async deleteUserData(@Query() query: DeleteUserReqQueryDTO) {
    const user = await this.userService.deleteUserDataByEmail(query.email);
    return { message: "User data deleted", data: { user }, status_code: "" };
  }
}
