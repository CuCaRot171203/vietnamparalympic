import { Module } from "@nestjs/common";
import { StatisticsService } from "./statistics.service";
import { StatisticsController } from "./statistics.controller";
import { PrismaModule } from "../../prisma/prisma.module";
import { WebsiteAnalyticsController } from "./website-analytics.controller";
import { WebsiteAnalyticsService } from "./website-analytics.service";

@Module({
  imports: [PrismaModule],
  providers: [StatisticsService, WebsiteAnalyticsService],
  controllers: [StatisticsController, WebsiteAnalyticsController],
})
export class StatisticsModule {}
