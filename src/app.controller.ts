import { Controller, Get } from "@nestjs/common";
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

@ApiTags("health")
@ApiBearerAuth()
@Controller()
export class AppController {
  @Get()
  @ApiOperation({ summary: "Health check" })
  @ApiOkResponse({ description: "API is up" })
  getRoot() {
    return {
      message: "hello from create-prisma + nest",
    };
  }
}
