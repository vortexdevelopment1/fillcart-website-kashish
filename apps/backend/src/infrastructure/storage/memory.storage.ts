import crypto from "node:crypto";
import type { IStorageService, UploadFileInput, UploadResult } from "./storage.interface.js";

/**
 * In-memory storage adapter used in automated unit/integration tests and local fallback.
 */
export class InMemoryStorageService implements IStorageService {
  private readonly files = new Map<string, { buffer: Buffer; mimeType: string }>();

  public async uploadFile(input: UploadFileInput): Promise<UploadResult> {
    const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const key = `${input.folder}/${input.ownerId}/${crypto.randomUUID()}_${safeName}`;
    this.files.set(key, { buffer: input.buffer, mimeType: input.mimeType });

    return {
      key,
      url: `https://storage.fillcart.local/${key}`,
      provider: "memory",
      mimeType: input.mimeType,
      bytes: input.buffer.byteLength,
    };
  }

  public async deleteFile(key: string): Promise<void> {
    this.files.delete(key);
  }

  public hasFile(key: string): boolean {
    return this.files.has(key);
  }
}
