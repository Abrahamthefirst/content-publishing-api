import {
  Controller,
  Post,
  Get,
  Param,
  Query,
  Req,
  Body,
  UseGuards,
} from "@nestjs/common";
import { EventService } from "../../modules/event/event.service";
import { GetEventReqQuery } from "./dto/event.dto";
import type { AuthRequest } from "../../modules/auth/types/auth.types";
import { EVENT_STATUS } from "../../modules/event/types/event.types";
import { CreateEventReqDTO } from "./dto/event.dto";
import { RolesGuard } from "../../modules/permission/guards/roles.guard";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
@ApiTags("events")
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: "Missing or invalid access token" })
@Controller("events")
export class EventController {
  constructor(private eventService: EventService) {}

  @Post()
  @ApiOperation({ summary: "Record an article event" })
  @ApiCreatedResponse({ description: "Created event" })
  async createArticleEvent(@Body() body: CreateEventReqDTO) {
    const { status, ...dto } = body;
    const eventStatus = status as EVENT_STATUS;
    const event = await this.eventService.create({
      ...dto,
      status: eventStatus,
    });

    return event;
  }

  @Get("")
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: "List events by actor and status" })
  @ApiOkResponse({ description: "Matching events" })
  async getEvent(@Req() req: AuthRequest, @Query() query: GetEventReqQuery) {
    let { status, actorId } = query;
    const eventStatus = status as EVENT_STATUS;
    const event = await this.eventService.get(req, {
      status: eventStatus,
      actorId,
    });

    return event;
  }

  @Get("/:id")
  @ApiOperation({ summary: "Get an event by id" })
  @ApiParam({ name: "id", format: "uuid" })
  @ApiOkResponse({ description: "The event" })
  async getEventById(@Param("id") id: string) {
    const event = await this.eventService.getById(id);

    return event;
  }
}
