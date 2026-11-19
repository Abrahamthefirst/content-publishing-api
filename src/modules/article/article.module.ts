import { Module } from "@nestjs/common";

import { ArticleService } from "./article.service";
import { ArticleController } from "../../api/article/article.controller";
import { RepositoryModule } from "../repositories/repository.module";
import { PermissionModule } from "../permission/permission.module";
import { NotificationModule } from "../notification/notification.module";

@Module({
  imports: [PermissionModule, RepositoryModule, NotificationModule],
  providers: [ArticleService],
  controllers: [ArticleController],
})
export class ArticleModule {}
