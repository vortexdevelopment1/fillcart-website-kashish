import crypto from "node:crypto";
import { InternalServerError, BadRequestError } from "../../errors/app-error.js";
import type { IStorageService, UploadFileInput, UploadResult } from "./storage.interface.js";

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  baseFolder: string;
}

/**
 * Signed REST upload adapter for Cloudinary (development/MVP storage).
 * Avoids heavy SDK dependencies and works cleanly with native fetch in Node 20+.
 */
export class CloudinaryStorageService implements IStorageService {
  constructor(private readonly config: CloudinaryConfig) {}

  public computeSignature(params: Record<string, string>): string {
    const sorted = Object.keys(params)
      .sort()
      .map((k) => `${k}=${params[k]}`)
      .join("&");
    return crypto
      .createHash("sha1")
      .update(`${sorted}${this.config.apiSecret}`)
      .digest("hex");
  }

  public async uploadFile(input: UploadFileInput): Promise<UploadResult> {
    if (!this.config.cloudName || !this.config.apiKey || !this.config.apiSecret) {
      throw new InternalServerError(
        "Cloudinary credentials are not configured (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET)"
      );
    }

    const timestamp = Math.floor(Date.now() / 1000).toString();
    const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const baseName = safeName.replace(/\.[^.]+$/, "") || "file";
    const folder = `${this.config.baseFolder}/${input.folder}/${input.ownerId}`;
    const publicId = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}_${baseName}`;

    const signParams = { folder, public_id: publicId, timestamp };
    const signature = this.computeSignature(signParams);

    const resourceType = input.mimeType === "application/pdf" ? "raw" : "image";
    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
      this.config.cloudName
    )}/${resourceType}/upload`;

    const form = new FormData();
    form.append(
      "file",
      new Blob([new Uint8Array(input.buffer)], { type: input.mimeType }),
      safeName
    );
    form.append("api_key", this.config.apiKey);
    form.append("timestamp", timestamp);
    form.append("signature", signature);
    form.append("folder", folder);
    form.append("public_id", publicId);

    const res = await fetch(endpoint, { method: "POST", body: form });
    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw new BadRequestError(`Cloudinary upload failed: ${errText}`);
    }

    const body = (await res.json()) as { public_id: string; secure_url: string; bytes?: number };
    return {
      key: body.public_id,
      url: body.secure_url,
      provider: "cloudinary",
      mimeType: input.mimeType,
      bytes: body.bytes ?? input.buffer.byteLength,
    };
  }

  public async deleteFile(key: string): Promise<void> {
    if (!this.config.cloudName || !this.config.apiKey || !this.config.apiSecret) {
      return;
    }

    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = this.computeSignature({ public_id: key, timestamp });
    const resourceType = key.toLowerCase().endsWith(".pdf") ? "raw" : "image";
    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
      this.config.cloudName
    )}/${resourceType}/destroy`;

    const form = new FormData();
    form.append("public_id", key);
    form.append("api_key", this.config.apiKey);
    form.append("timestamp", timestamp);
    form.append("signature", signature);

    await fetch(endpoint, { method: "POST", body: form }).catch(() => undefined);
  }
}
