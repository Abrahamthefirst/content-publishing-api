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
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";

@ApiTags("articles")
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: "Missing or invalid access token" })
@Controller("articles")
export class ArticleController {
  constructor(private articleService: ArticleService) {}

  private readonly logger = new Logger(ArticleController.name);

  @Get()
  @ApiOperation({ summary: "List articles, optionally filtered by status" })
  @ApiOkResponse({ description: "Articles returned in `data`" })
  async getArticles(
    @Req() req: AuthRequest,

    @Query() query: ArticleReqFilter,
  ) {
    const articles = await this.articleService.getArticles(query);
    return { message: "", data: articles, status_code: "" };
  }

  @Post()
  @ApiOperation({ summary: "Create an article for the current user" })
  @ApiOkResponse({ description: "Created article returned in `data`" })
  async createArticle(
    @Req() req: AuthRequest,
    @Body() body: CreateArticleBodyReqDto,
  ) {
    const article = await this.articleService.create(req.user.id, body);
    return { message: "", data: article, status_code: "" };
  }

  @Patch(":id")
  @ApiOperation({ summary: "Move an article through its workflow (publish, reject, archive…)" })
  @ApiParam({ name: "id", description: "Article id", format: "uuid" })
  @ApiOkResponse({ description: "Updated article returned in `data`" })
  @ApiForbiddenResponse({ description: "Caller may not perform this transition" })
  @ApiNotFoundResponse({ description: "Article not found" })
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
