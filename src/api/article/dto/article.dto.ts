import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsString, IsOptional } from "class-validator";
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
