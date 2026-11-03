import { Module } from "@nestjs/common";
import { RepositoryModule } from "../repositories/repository.module";
import { UserService } from "./user.service";
import { AdminController } from "../../api/admin/admin.controller";

@Module({
  imports: [RepositoryModule],
  providers: [UserService],
  controllers: [AdminController],
  exports: [UserService],
})
export class UserModule {}
