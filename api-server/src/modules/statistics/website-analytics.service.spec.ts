import "reflect-metadata";
import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { DEFAULT_WEBSITE_ANALYTICS } from "@vietnam-parasports/shared";
import { PrismaService } from "../../prisma/prisma.service";
import { WebsiteAnalyticsService } from "./website-analytics.service";
import { WebsiteAnalyticsController } from "./website-analytics.controller";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RolesGuard } from "../auth/roles.guard";

describe("WebsiteAnalyticsService", () => {
  const row = { id: "website", data: DEFAULT_WEBSITE_ANALYTICS, version: 2 };
  let service: WebsiteAnalyticsService;
  let table: { findUnique: jest.Mock; updateMany: jest.Mock; findUniqueOrThrow: jest.Mock };

  beforeEach(() => {
    table = {
      findUnique: jest.fn().mockResolvedValue(row),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findUniqueOrThrow: jest.fn().mockResolvedValue(row),
    };
    const tx = { websiteAnalyticsDemo: table };
    const prisma = {
      ...tx,
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    };
    service = new WebsiteAnalyticsService(prisma as unknown as PrismaService);
  });

  it("requires an initialized demo table record without writing on read", async () => {
    await expect(service.read()).resolves.toEqual(row);
    expect(table.updateMany).not.toHaveBeenCalled();
    table.findUnique.mockResolvedValue(null);
    await expect(service.read()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it("updates only the demo record with a matching version", async () => {
    await expect(service.save({ data: DEFAULT_WEBSITE_ANALYTICS, version: 1 })).resolves.toEqual(
      row
    );
    expect(table.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "website", version: 1 },
        data: expect.objectContaining({ version: { increment: 1 } }),
      })
    );
  });

  it("rejects conflicting edits without overwriting the record", async () => {
    table.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.save({ data: DEFAULT_WEBSITE_ANALYTICS, version: 1 })
    ).rejects.toBeInstanceOf(ConflictException);
    expect(table.findUniqueOrThrow).not.toHaveBeenCalled();
  });

  it("rejects malformed payloads before touching the database", async () => {
    const data = structuredClone(DEFAULT_WEBSITE_ANALYTICS);
    data.daily[0].sessions = -1;
    await expect(service.save({ data, version: 1 })).rejects.toBeInstanceOf(BadRequestException);
    expect(table.updateMany).not.toHaveBeenCalled();
  });

  it("protects reads and writes with JWT and administrator roles", () => {
    expect(Reflect.getMetadata("__guards__", WebsiteAnalyticsController)).toEqual([
      JwtAuthGuard,
      RolesGuard,
    ]);
    expect(Reflect.getMetadata("roles", WebsiteAnalyticsController)).toEqual([
      "SUPER_ADMIN",
      "ADMIN",
    ]);
  });
});
