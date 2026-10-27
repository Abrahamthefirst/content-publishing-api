import {
  Controller,
  Get,
  Post,
  Req,
  Query,
  Patch,
  Body,
  Logger,
  Param,
} from "@nestjs/common";
import {
  ArticleReqFilter,
  CreateArticleBodyReqDto,
  UpdateArticleStatusReqBody,
} from "./dto/article.dto";
import type { AuthRequest } from "../../modules/auth/types/auth.types";
import { ArticleService } from "../../modules/article/article.service";

@Controller("articles")
export class ArticleController {
  constructor(private articleService: ArticleService) {}

  private readonly logger = new Logger(ArticleController.name);

  @Get()
  async getArticles(
    @Req() req: AuthRequest,

    @Query() query: ArticleReqFilter,
  ) {
    const articles = await this.articleService.getArticles(query);
    return { message: "", data: articles, status_code: "" };
  }

  @Get()
  async createArticle(
    @Req() req: AuthRequest,
    @Body() body: CreateArticleBodyReqDto,
  ) {
    const article = this.articleService.create(req.user.id, body);
    return { message: "", data: article, status_code: "" };
  }

  @Patch(":id")
  async updateArticleStatus(
    @Req() req: AuthRequest,
    @Param("id") id: string,
    @Body() body: UpdateArticleStatusReqBody,
  ) {
    this.logger.debug("article.update.requested", {
      articleId: id,
      actorId: req.user.id,
      event: body.article_event,
    });

    const article = await this.articleService.updateStatus(req.user, {
      articleId: id,
      event: body.article_event,
    });

    return { message: "", data: article, status_code: "" };
  }
}
