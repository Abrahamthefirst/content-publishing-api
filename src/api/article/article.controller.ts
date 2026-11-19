import {
  Controller,
  Get,
  Post,
  Req,
  Query,
  Patch,
  Put,
  Delete,
  Body,
  Logger,
  Param,
  ParseUUIDPipe,
} from "@nestjs/common";
import {
  ArticleReqFilter,
  CreateArticleBodyReqDto,
  UpdateArticleStatusReqBody,
  CreateResponseReqBody,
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
import { UseGuards } from "@nestjs/common";
import { SubscriptonGuard } from "../../modules/permission/guards/subscription.guard";
import { Subscriptions } from "../../decorators/subscription.decorator";
import { SUBSCRIPTION_TIER } from "../../modules/subscription/types/subscription.types";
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

  // Declared before GET :id so "saved" is not captured as an article id.
  @Get("saved")
  @ApiOperation({ summary: "List the current user's saved articles" })
  @ApiOkResponse({ description: "Saved articles returned in `data`, newest first" })
  async getSavedArticles(@Req() req: AuthRequest) {
    const saved = await this.articleService.getSaved(req.user);
    return { message: "", data: saved, status_code: "" };
  }

  @Get(":id")
  @ApiOperation({
    summary: "Read one article",
    description:
      "Published articles are readable by any signed-in user; unpublished ones only by their author or an admin.",
  })
  @ApiParam({ name: "id", description: "Article id", format: "uuid" })
  @ApiOkResponse({ description: "The article in `data`" })
  @ApiNotFoundResponse({ description: "No such article, or not readable by this user" })
  async getArticle(
    @Req() req: AuthRequest,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    const article = await this.articleService.getReadableById(req.user, id);
    return { message: "", data: article, status_code: 200 };
  }

  

  @Post()
  @ApiOperation({ summary: "Create an article for the current user" })
  
  @ApiOkResponse({ description: "Created article returned in `data`" })
  @UseGuards(SubscriptonGuard)
  @Subscriptions(SUBSCRIPTION_TIER.STARTER, SUBSCRIPTION_TIER.ELITE, SUBSCRIPTION_TIER.PRO)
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
      reason: body.reason,
    });

    return { message: "", data: article, status_code: 200 };
  }

  @Put(":id/save")
  @ApiOperation({ summary: "Save an article for the current user (repeating it is harmless)" })
  @ApiParam({ name: "id", description: "Article id", format: "uuid" })
  @ApiOkResponse({ description: "The saved row returned in `data`" })
  @ApiNotFoundResponse({ description: "No such article, or not readable by this user" })
  async saveArticle(
    @Req() req: AuthRequest,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    const saved = await this.articleService.save(req.user, id);
    return { message: "", data: saved, status_code: 200 };
  }

  @Delete(":id/save")
  @ApiOperation({ summary: "Remove an article from the current user's saved list" })
  @ApiParam({ name: "id", description: "Article id", format: "uuid" })
  @ApiOkResponse({ description: "The removed row's id returned in `data`" })
  @ApiNotFoundResponse({ description: "The user had not saved this article" })
  async unsaveArticle(
    @Req() req: AuthRequest,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    const removed = await this.articleService.unsave(req.user, id);
    return { message: "", data: removed, status_code: 200 };
  }

  @Get(":id/responses")
  @ApiOperation({ summary: "Read an article's responses as a thread" })
  @ApiParam({ name: "id", description: "Article id", format: "uuid" })
  @ApiOkResponse({ description: "Top-level responses with nested `replies`, oldest first, in `data`" })
  @ApiNotFoundResponse({ description: "No such article, or not readable by this user" })
  async getResponses(
    @Req() req: AuthRequest,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    const responses = await this.articleService.getResponses(req.user, id);
    return { message: "", data: responses, status_code: 200 };
  }

  @Post(":id/responses")
  @ApiOperation({ summary: "Respond to an article, or reply to a response with `parentId`" })
  @ApiParam({ name: "id", description: "Article id", format: "uuid" })
  @ApiOkResponse({ description: "The created response in `data`" })
  @ApiNotFoundResponse({ description: "No such article or parent response" })
  async createResponse(
    @Req() req: AuthRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: CreateResponseReqBody,
  ) {
    const response = await this.articleService.createResponse(req.user, id, body);
    return { message: "", data: response, status_code: 200 };
  }

  @Delete(":id/responses/:responseId")
  @ApiOperation({ summary: "Delete a response; replies under it stay" })
  @ApiParam({ name: "id", description: "Article id", format: "uuid" })
  @ApiParam({ name: "responseId", format: "uuid" })
  @ApiOkResponse({ description: "The deleted response's id in `data`" })
  @ApiForbiddenResponse({ description: "Caller did not write this response and is not an admin" })
  @ApiNotFoundResponse({ description: "No such response on this article" })
  async deleteResponse(
    @Req() req: AuthRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("responseId", ParseUUIDPipe) responseId: string,
  ) {
    const deleted = await this.articleService.deleteResponse(req.user, id, responseId);
    return { message: "", data: deleted, status_code: 200 };
  }
}
