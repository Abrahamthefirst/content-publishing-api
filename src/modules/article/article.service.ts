import { ForbiddenException, Injectable } from "@nestjs/common";
import { ArticleRepository } from "../repositories/article.repository";
import type { ARTICLE_EVENT, ARTICLE_STATUS } from "./types/article.types";
import { PermissionService } from "../permission/permission.service";
import { NotFoundException } from "@nestjs/common";
import type { AuthJWT } from "../auth/types/jwt.types";
import {
  authorize,
  getPolicyScope,
} from "../permission/policies/resource.policy.utils";
import { type RESOURCE } from "../permission/policies/resource.policy";

@Injectable()
export class ArticleService {
  constructor(
    private articleRepository: ArticleRepository,
    private permissions: PermissionService,
  ) {}

  name: RESOURCE = "ARTICLE";

  
  async create(
    userId: string,
    input: {
      title: string;
      authorId: string;
      content: string;
      status: string;
    },
  ) {
    const article = await this.articleRepository.create(input);

    return article;
  }

  async getById(id: string) {
    const article = await this.articleRepository.getById(id);

    return article;
  }

  async getArticles(filters: { status: ARTICLE_STATUS }) {
    const articles = await this.articleRepository.get(filters);

    return articles;
  }

  async getArticlesByUserId(userId: string) {
    const articles = await this.articleRepository.getByAuthorId(userId);

    return articles;
  }

  async delete(user: AuthJWT, articleId: string) {
    const article = await this.articleRepository.getById(articleId);
    if (!article) {
      throw new NotFoundException("Article not found");
    }
    const can = authorize(user.account_type, "ARTICLE", "DELETE", {
      actorId: user.id,
      ownerId: article.authorId,
    });

    if (!can) {
      throw new ForbiddenException("cannot carry out action");
    }
    const result = await this.articleRepository.deleteById(articleId);
    if (!result) {
      //I need to handle this
    }
    return result;
  }

  async updateStatus(
    user: AuthJWT,
    input: { status: string; articleId: string; event: ARTICLE_EVENT },
  ) {
    const article = await this.articleRepository.getById(input.articleId);
    if (!article) {
      throw new NotFoundException("Article not found");
    }

    const nextStatus = this.permissions.assertArticleTransition(
      user.account_type,
      input.event,
      article.status,
    );

    const can = authorize(user.account_type, "ARTICLE", "UPDATE", {
      actorId: user.id,
      ownerId: article.authorId,
    });

    if (!can) {
      throw new ForbiddenException("cannot carry out action");
    }
    return this.articleRepository.updateStatus(input.articleId, nextStatus);
  }
}
