import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsString, IsOptional, IsNotEmpty, MaxLength, IsUUID } from "class-validator";
import {
  ARTICLE_EVENT_LIST,
  ARTICLE_STATUS_LIST,
  type ARTICLE_EVENT,
  type ARTICLE_STATUS,
} from "../../../modules/article/types/article.types";

export class ArticleReqFilter {
  @ApiPropertyOptional({ enum: ARTICLE_STATUS_LIST, description: "Filter by article status" })
  @IsOptional()
  @IsIn(ARTICLE_STATUS_LIST)
  status: ARTICLE_STATUS;
}

export class UpdateArticleStatusReqBody {
  @ApiProperty({ enum: ARTICLE_EVENT_LIST, example: "PUBLISH_ARTICLE" })
  @IsIn(ARTICLE_EVENT_LIST)
  article_event: ARTICLE_EVENT;

  @ApiProperty({
    example: "Needs a stronger source for the second claim.",
    description: "Why the transition happened; saved to the article's event log.",
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason: string;
}

export class CreateArticleBodyReqDto {
  @ApiProperty({ example: "My first article" })
  @IsString()
  title: string;

  @ApiProperty({ format: "uuid" })
  @IsString()
  authorId: string;

  @ApiProperty({ example: "Article body…" })
  @IsString()
  content: string;
}

export class CreateResponseReqBody {
  @ApiProperty({ description: "The response text", maxLength: 10000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  content: string;

  @ApiPropertyOptional({
    format: "uuid",
    description: "Set to reply to another response; omit to respond to the article",
  })
  @IsOptional()
  @IsUUID()
  parentId?: string;
}
