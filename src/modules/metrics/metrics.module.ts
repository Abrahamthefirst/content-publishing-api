import { Module } from "@nestjs/common";
import { MetricsController } from "../../api/metrics/metrics.controller";
import { RepositoryModule } from "../repositories/repository.module";
import { MetricsService } from "./metrics.service";

@Module({
  imports: [RepositoryModule],
  providers: [MetricsService],
  controllers: [MetricsController],
})
export class MetricsModule {}
