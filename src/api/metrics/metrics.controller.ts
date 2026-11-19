import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { Public } from "../../decorators/auth.decorator";
import type { AuthRequest } from "../../modules/auth/types/auth.types";
import { MetricsService } from "../../modules/metrics/metrics.service";
import {
  ArticleMetricsResDto,
  AuthorMetricsResDto,
  RecordViewReqDto,
} from "./dto/metrics.dto";

@ApiTags("metrics")
@Controller("metrics")
export class MetricsController {
  constructor(private metricsService: MetricsService) {}

  @Post("articles/:articleId/views")
  @Public()
  @HttpCode(200)
  @ApiOperation({
    summary: "Record a view of a published article",
    description:
      "Public, so anonymous visitors count. Each device counts once per article; repeat calls succeed without changing the count.",
  })
  @ApiOkResponse({ description: "View recorded" })
  @ApiBadRequestResponse({ description: "Invalid article or device ID" })
  @ApiNotFoundResponse({ description: "Article not found or not published" })
  async recordView(
    @Param("articleId", ParseUUIDPipe) articleId: string,
    @Body() dto: RecordViewReqDto,
  ) {
    await this.metricsService.recordView(articleId, dto.deviceId);

    return { message: "view recorded", statusCode: 200 };
  }

  @Get("articles/:articleId")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Unique viewers and earnings for one article" })
  @ApiOkResponse({ type: ArticleMetricsResDto })
  @ApiUnauthorizedResponse({ description: "Missing or invalid access token" })
  @ApiForbiddenResponse({ description: "Only the article's author or an admin" })
  @ApiNotFoundResponse({ description: "Article not found" })
  async getArticleMetrics(
    @Req() req: AuthRequest,
    @Param("articleId", ParseUUIDPipe) articleId: string,
  ) {
    const data = await this.metricsService.getArticleMetrics(req.user, articleId);

    return { message: "article metrics fetched", data, statusCode: 200 };
  }

  @Get("authors/me")
  @ApiBearerAuth()
  @ApiOperation({ summary: "The current author's viewers and earnings, per article and in total" })
  @ApiOkResponse({ type: AuthorMetricsResDto })
  @ApiUnauthorizedResponse({ description: "Missing or invalid access token" })
  @ApiForbiddenResponse({ description: "Only authors and admins" })
  async getMyMetrics(@Req() req: AuthRequest) {
    const data = await this.metricsService.getAuthorMetrics(req.user, req.user.id);

    return { message: "author metrics fetched", data, statusCode: 200 };
  }

  @Get("authors/:authorId")
  @ApiBearerAuth()
  @ApiOperation({ summary: "An author's viewers and earnings (admin, or that author)" })
  @ApiOkResponse({ type: AuthorMetricsResDto })
  @ApiUnauthorizedResponse({ description: "Missing or invalid access token" })
  @ApiForbiddenResponse({ description: "Only that author or an admin" })
  async getAuthorMetrics(
    @Req() req: AuthRequest,
    @Param("authorId", ParseUUIDPipe) authorId: string,
  ) {
    const data = await this.metricsService.getAuthorMetrics(req.user, authorId);

    return { message: "author metrics fetched", data, statusCode: 200 };
  }
}
