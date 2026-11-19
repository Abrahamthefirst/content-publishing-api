import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsString, IsOptional, IsNotEmpty } from "class-validator";
import { EVENT_STATUS, EVENT_STATUS_LIST } from "../../../modules/event/types/event.types";
import { ARTICLE_EVENT_LIST, type ARTICLE_EVENT } from "../../../modules/article/types/article.types";

export class GetEventReqQuery {
  @ApiProperty({ format: "uuid" })
  @IsString()
  actorId: string;

  @ApiProperty({ enum: EVENT_STATUS_LIST })
  @IsIn(EVENT_STATUS_LIST)
  status: EVENT_STATUS;
}

export class CreateEventReqDTO {
  @ApiProperty({ format: "uuid" })
  @IsString()
  actorId: string;

  @ApiPropertyOptional({ format: "uuid" })
  @IsString()
  @IsOptional()
  articleId?: string;

  @ApiProperty({ enum: EVENT_STATUS_LIST })
  @IsIn(EVENT_STATUS_LIST)
  status: EVENT_STATUS;

  @ApiProperty({ enum: ARTICLE_EVENT_LIST })
  @IsIn(ARTICLE_EVENT_LIST)
  event: ARTICLE_EVENT;

  @ApiPropertyOptional({ format: "date-time" })
  @IsString()
  @IsOptional()
  resolvedAt?: string;

  @ApiProperty({ description: "Why the event was raised" })
  @IsString()
  @IsNotEmpty()
  reason: string;
}
