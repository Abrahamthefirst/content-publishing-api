import { ApiProperty } from "@nestjs/swagger";
import { IsUUID } from "class-validator";

export class RecordViewReqDto {
  @ApiProperty({
    format: "uuid",
    description:
      "Stable ID the client generates once per device (e.g. crypto.randomUUID() kept in storage)",
  })
  @IsUUID()
  deviceId: string;
}

// Response shapes — documentation only, not used for validation.

export class ArticleMetricsResDto {
  @ApiProperty({ format: "uuid" })
  articleId: string;

  @ApiProperty({ example: 250, description: "Distinct devices that viewed the article" })
  uniqueViewers: number;

  @ApiProperty({ example: 1000, description: "Kobo: 500 per full 100 unique viewers" })
  earningsKobo: number;
}

export class AuthorArticleMetricsDto {
  @ApiProperty({ format: "uuid" })
  id: string;

  @ApiProperty({ example: "My first article" })
  title: string;

  @ApiProperty({ example: "PUBLISHED" })
  status: string;

  @ApiProperty({ example: 250 })
  uniqueViewers: number;

  @ApiProperty({ example: 1000 })
  earningsKobo: number;
}

export class AuthorMetricsResDto {
  @ApiProperty({ format: "uuid" })
  authorId: string;

  @ApiProperty({ example: 250 })
  totalUniqueViewers: number;

  @ApiProperty({
    example: 1000,
    description: "Kobo. Sum of each article's earnings; viewers are not pooled across articles",
  })
  totalEarningsKobo: number;

  @ApiProperty({ type: [AuthorArticleMetricsDto] })
  articles: AuthorArticleMetricsDto[];
}
