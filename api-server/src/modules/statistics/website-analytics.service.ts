import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { saveWebsiteAnalyticsSchema } from "@vietnam-parasports/shared";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class WebsiteAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async read() {
    const record = await this.prisma.websiteAnalyticsDemo.findUnique({ where: { id: "website" } });
    if (!record)
      throw new ServiceUnavailableException(
        "Chưa khởi tạo bảng dữ liệu analytics mẫu. Vui lòng chạy migration."
      );
    return record;
  }

  async save(body: unknown) {
    const parsed = saveWebsiteAnalyticsSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException({
        message: "Dữ liệu analytics không hợp lệ.",
        errors: parsed.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    const { data, version } = parsed.data;
    data.daily.sort((a, b) => a.date.localeCompare(b.date));
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.websiteAnalyticsDemo.updateMany({
        where: { id: "website", version },
        data: { data: data as Prisma.InputJsonValue, version: { increment: 1 } },
      });
      if (!result.count)
        throw new ConflictException(
          "Dữ liệu đã thay đổi hoặc chưa khởi tạo. Tải lại dữ liệu trước khi lưu."
        );
      return tx.websiteAnalyticsDemo.findUniqueOrThrow({ where: { id: "website" } });
    });
  }
}
