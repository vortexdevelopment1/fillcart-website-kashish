import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { ApiError } from "../../utils/ApiError.js";

const PRESCRIPTION_FOLDER = "fillcart/prescriptions";
const SIGNED_URL_TTL_SECONDS = 15 * 60;

export interface CloudinaryUploadResult {
  publicId: string;
  resourceType: string;
  url: string;
}

export interface CloudinaryStorage {
  upload(buffer: Buffer, mime: string, originalName: string): Promise<CloudinaryUploadResult>;
  delete(publicId: string, resourceType?: string | null): Promise<void>;
  getSignedUrl(
    publicId: string,
    resourceType?: string | null,
    expiresInSeconds?: number
  ): string;
}

function getConfiguredCloudinary(): typeof cloudinary {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new ApiError(
      503,
      "Prescription storage service is temporarily unavailable",
      "STORAGE_UNAVAILABLE"
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return cloudinary;
}

export const cloudinaryStorage: CloudinaryStorage = {
  async upload(
    buffer: Buffer,
    mime: string,
    originalName: string
  ): Promise<CloudinaryUploadResult> {
    const client = getConfiguredCloudinary();
    const baseName = originalName
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 60);
    const resourceType = mime === "application/pdf" ? "raw" : "auto";

    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      const stream = client.uploader.upload_stream(
        {
          folder: PRESCRIPTION_FOLDER,
          resource_type: resourceType,
          type: "authenticated",
          use_filename: true,
          unique_filename: true,
          filename_override: baseName || "prescription",
        },
        (err, res) => {
          if (err || !res) {
            const httpCode = (err as { http_code?: number } | undefined)?.http_code;
            if (httpCode === 400) {
              reject(
                new ApiError(
                  400,
                  err?.message || "Invalid prescription file content",
                  "INVALID_FILE_DATA"
                )
              );
              return;
            }
            reject(
              new ApiError(
                502,
                err?.message || "Failed to upload prescription file",
                "STORAGE_UPLOAD_FAILED"
              )
            );
            return;
          }
          resolve(res);
        }
      );
      stream.end(buffer);
    });

    return {
      publicId: result.public_id,
      resourceType: result.resource_type,
      url: result.secure_url,
    };
  },

  async delete(publicId: string, resourceType?: string | null): Promise<void> {
    const client = getConfiguredCloudinary();
    await client.uploader.destroy(publicId, {
      resource_type: resourceType || "image",
      type: "authenticated",
    });
  },

  getSignedUrl(
    publicId: string,
    resourceType?: string | null,
    expiresInSeconds: number = SIGNED_URL_TTL_SECONDS
  ): string {
    const client = getConfiguredCloudinary();
    const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;

    return client.url(publicId, {
      resource_type: resourceType || "image",
      type: "authenticated",
      sign_url: true,
      secure: true,
      expires_at: expiresAt,
    });
  },
};
