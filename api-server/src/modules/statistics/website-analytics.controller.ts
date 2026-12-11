import { Body, Controller, Get, Header, Put, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { WebsiteAnalyticsService } from "./website-analytics.service";

@Controller("statistics/website-analytics-demo")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("SUPER_ADMIN", "ADMIN")
export class WebsiteAnalyticsController {
  constructor(private readonly analytics: WebsiteAnalyticsService) {}

  @Get()
  @Header("Cache-Control", "private, no-store")
  read() {
    return this.analytics.read();
  }

  @Put()
  @Header("Cache-Control", "private, no-store")
  save(@Body() body: unknown) {
    return this.analytics.save(body);
  }
}
