import { InternalServerError } from "../../errors/app-error.js";
import type { IStorageService, UploadFileInput, UploadResult } from "./storage.interface.js";

export interface S3StorageConfig {
  bucket: string;
  region: string;
}

/**
 * AWS S3 storage adapter placeholder.
 * Swap implementation using `@aws-sdk/client-s3` when migrating from Cloudinary to S3.
 */
export class S3StorageService implements IStorageService {
  constructor(private readonly config: S3StorageConfig) {}

  public async uploadFile(_input: UploadFileInput): Promise<UploadResult> {
    throw new InternalServerError(
      `AWS S3 storage adapter is configured (bucket=${this.config.bucket}, region=${this.config.region}) but @aws-sdk/client-s3 is not yet wired.`
    );
  }

  public async deleteFile(_key: string): Promise<void> {
    throw new InternalServerError("AWS S3 deleteFile is not yet wired.");
  }
}
