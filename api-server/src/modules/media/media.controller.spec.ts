import { BadRequestException } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { MediaController } from "./media.controller";
import { MediaService } from "./media.service";

describe("MediaController upload limits", () => {
  let directory: string;
  let controller: MediaController;

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), "parasport-media-test-"));
    controller = new MediaController({} as MediaService);
  });

  afterEach(() => {
    for (const entry of fs.readdirSync(directory)) {
      fs.unlinkSync(path.join(directory, entry));
    }
    fs.rmdirSync(directory);
  });

  function file(extension: "webp" | "webm", size: number): Express.Multer.File {
    const filename = `sample.${extension}`;
    const filePath = path.join(directory, filename);
    const header = extension === "webp"
      ? Buffer.from("RIFF0000WEBP")
      : Buffer.from([0x1a, 0x45, 0xdf, 0xa3]);
    fs.writeFileSync(filePath, header);
    return {
      originalname: filename,
      filename,
      path: filePath,
      mimetype: extension === "webp" ? "image/webp" : "video/webm",
      size,
    } as Express.Multer.File;
  }

  it.each(["webp", "webm"] as const)("accepts %s at exactly 100 MB", async (extension) => {
    const result = await controller.uploadFile(file(extension, 100 * 1024 * 1024), "true");
    expect(result.success).toBe(true);
    expect(result.data.size).toBe(100 * 1024 * 1024);
    expect(result.data.url).toContain(`sample.${extension}`);
  });

  it.each(["webp", "webm"] as const)("rejects %s above 100 MB and removes it", async (extension) => {
    const uploaded = file(extension, 100 * 1024 * 1024 + 1);
    await expect(controller.uploadFile(uploaded, "true")).rejects.toThrow(BadRequestException);
    expect(fs.existsSync(uploaded.path)).toBe(false);
  });
});
