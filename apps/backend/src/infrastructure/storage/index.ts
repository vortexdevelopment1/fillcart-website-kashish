import type { AppConfig } from "../../config/env.schema.js";
import type { IStorageService } from "./storage.interface.js";
import { CloudinaryStorageService } from "./cloudinary.storage.js";
import { S3StorageService } from "./s3.storage.js";
import { InMemoryStorageService } from "./memory.storage.js";

export type { IStorageService, UploadFileInput, UploadResult } from "./storage.interface.js";
export { CloudinaryStorageService } from "./cloudinary.storage.js";
export { S3StorageService } from "./s3.storage.js";
export { InMemoryStorageService } from "./memory.storage.js";

export function createStorageService(config: AppConfig): IStorageService {
  if (config.NODE_ENV === "test" || config.STORAGE_PROVIDER === "memory") {
    return new InMemoryStorageService();
  }

  if (config.STORAGE_PROVIDER === "s3") {
    return new S3StorageService({
      bucket: config.AWS_S3_BUCKET ?? "",
      region: config.AWS_S3_REGION ?? "ap-south-1",
    });
  }

  // Default: Cloudinary in development when configured; fallback safely to memory if creds omitted
  if (config.CLOUDINARY_CLOUD_NAME && config.CLOUDINARY_API_KEY && config.CLOUDINARY_API_SECRET) {
    return new CloudinaryStorageService({
      cloudName: config.CLOUDINARY_CLOUD_NAME,
      apiKey: config.CLOUDINARY_API_KEY,
      apiSecret: config.CLOUDINARY_API_SECRET,
      baseFolder: config.CLOUDINARY_UPLOAD_FOLDER,
    });
  }

  return new InMemoryStorageService();
}
