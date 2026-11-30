import { Module } from "@nestjs/common";

import { ArticleService } from "./article.service";
import { ArticleController } from "../../api/article/article.controller";
import { RepositoryModule } from "../repositories/repository.module";
import { PermissionModule } from "../permission/permission.module";
import { NotificationModule } from "../notification/notification.module";
import { AiModule } from "../ai/ai.module";


@Module({
  imports: [PermissionModule, RepositoryModule, NotificationModule, AiModule],
  providers: [ArticleService],
  controllers: [ArticleController],
})
export class ArticleModule {}
