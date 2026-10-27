import { IsIn, IsString, IsOptional } from "class-validator";
import {
  ARTICLE_EVENT_LIST,
  ARTICLE_STATUS_LIST,
  type ARTICLE_EVENT,
  type ARTICLE_STATUS,
} from "../../../modules/article/types/article.types";

export class ArticleReqFilter {
  @IsOptional()
  @IsOptional()
  @IsIn(ARTICLE_STATUS_LIST)
  status: ARTICLE_STATUS;
}

export class UpdateArticleStatusReqBody {
  @IsIn(ARTICLE_EVENT_LIST)
  article_event: ARTICLE_EVENT;
}

export class CreateArticleBodyReqDto {
  @IsString()
  title: string;

  @IsString()
  authorId: string;

  @IsString()
  content: string;
}
