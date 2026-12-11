export interface UploadFileInput {
  /** Base64 or Buffer file bytes */
  buffer: Buffer;
  /** Original sanitized file name */
  fileName: string;
  /** Validated MIME type (e.g., image/jpeg, image/png, application/pdf) */
  mimeType: string;
  /** Logical sub-folder (e.g., "store-photos", "kyc-documents", "products", "avatars") */
  folder: string;
  /** Owner vendor/user ID for isolation and deterministic naming */
  ownerId: string;
}

export interface UploadResult {
  key: string;
  url: string;
  provider: "cloudinary" | "s3" | "memory";
  mimeType: string;
  bytes: number;
}

/**
 * Storage provider abstraction allowing seamless swap between
 * Cloudinary (development) and AWS S3 (production).
 */
export interface IStorageService {
  uploadFile(input: UploadFileInput): Promise<UploadResult>;
  deleteFile(key: string): Promise<void>;
}
