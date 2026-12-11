import { z } from "@fillcart/validations";

/**
 * Validates that an origin string is a valid HTTP/HTTPS URL
 * with no path (other than root '/'), no query string, no hash fragment,
 * and no embedded credentials. Normalizes the output to url.origin.
 */
function parseAndValidateOrigin(val: string): string {
  const trimmed = val.trim();
  if (!trimmed) {
    throw new Error("Origin cannot be empty");
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error(`Invalid URL format: "${trimmed}"`);
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(
      `Origin must use http: or https: protocol, received: "${url.protocol}"`
    );
  }

  if (url.username || url.password) {
    throw new Error("Origin cannot contain credentials");
  }

  if (url.pathname !== "" && url.pathname !== "/") {
    throw new Error(
      `Origin cannot include a path, received path: "${url.pathname}"`
    );
  }

  if (url.search) {
    throw new Error(
      `Origin cannot include query parameters, received: "${url.search}"`
    );
  }

  if (url.hash) {
    throw new Error(
      `Origin cannot include a hash fragment, received: "${url.hash}"`
    );
  }

  return url.origin;
}

export const envSchema = z.object({
  PORT: z
    .string()
    .default("4000")
    .transform((val, ctx) => {
      const parsed = parseInt(val, 10);
      if (isNaN(parsed) || parsed <= 0 || parsed > 65535) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `PORT must be a valid integer between 1 and 65535, received: "${val}"`,
        });
        return z.NEVER;
      }
      return parsed;
    }),

  HOST: z.string().min(1).default("127.0.0.1"),

  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  CORS_ORIGIN: z
    .string()
    .default("http://localhost:3000,http://127.0.0.1:3000")
    .transform((val, ctx) => {
      const rawOrigins = val
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      if (rawOrigins.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "CORS_ORIGIN must contain at least one origin",
        });
        return z.NEVER;
      }

      const validatedOrigins: string[] = [];
      for (const origin of rawOrigins) {
        if (origin === "*") {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              "Wildcard CORS origins are forbidden. Use explicit allowlisted origins.",
          });
          return z.NEVER;
        }

        try {
          const normalized = parseAndValidateOrigin(origin);
          validatedOrigins.push(normalized);
        } catch (err) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Invalid CORS origin "${origin}": ${(err as Error).message}`,
          });
          return z.NEVER;
        }
      }

      return Array.from(new Set(validatedOrigins));
    }),

  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),

  DATABASE_URL: z
    .string()
    .default(
      "postgresql://fillcart_app_user:fillcart_app_pass@127.0.0.1:5432/fillcart?schema=public"
    )
    .refine(
      (val) => val.startsWith("postgresql://") || val.startsWith("postgres://"),
      {
        message:
          "DATABASE_URL must be a valid PostgreSQL connection string starting with postgresql:// or postgres://",
      }
    ),

  MIGRATION_DATABASE_URL: z.string().optional(),

  // ---------------------------------------------------------------------------
  // Central Auth & JWT Configuration
  // ---------------------------------------------------------------------------
  JWT_ISSUER_URL: z
    .string()
    .url()
    .default("https://auth.fillcart.internal"),

  JWT_ACTIVE_KID: z.string().min(1).default("k-default-dev-1"),

  JWT_ACTIVE_PRIVATE_KEY_PEM: z.string().min(1).optional(),
  JWT_ACTIVE_PUBLIC_KEY_PEM: z.string().min(1).optional(),

  JWT_RETIRED_PUBLIC_KEYS: z
    .string()
    .default("[]")
    .transform((val, ctx) => {
      try {
        const parsed = JSON.parse(val);
        if (!Array.isArray(parsed)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "JWT_RETIRED_PUBLIC_KEYS must be a JSON array string",
          });
          return z.NEVER;
        }
        return parsed as Array<{ kid: string; publicKeyPem: string; retiredAt?: string; expiresAt?: string }>;
      } catch (e) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "JWT_RETIRED_PUBLIC_KEYS is not valid JSON",
        });
        return z.NEVER;
      }
    }),

  JWT_REVOKED_KIDS: z
    .string()
    .default("")
    .transform((val) =>
      val
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    ),

  CONFIG_VERSION: z.string().default("v1"),
  REVOCATION_CONFIG_DIGEST: z.string().optional(),

  // OTP & SMS Gateway Configuration
  OTP_HMAC_SECRET: z.string().min(16).default("fillcart-dev-otp-hmac-secret-min16chars!"),
  MSG91_AUTH_KEY: z.string().optional(),
  MSG91_TEMPLATE_ID: z.string().optional(),
  MSG91_BASE_URL: z.string().url().default("https://control.msg91.com"),

  // Storage Configuration (Cloudinary in development, ready to swap to AWS S3)
  STORAGE_PROVIDER: z
    .enum(["cloudinary", "s3", "memory"])
    .default("cloudinary"),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_UPLOAD_FOLDER: z.string().min(1).default("fillcart/vendors"),
  AWS_S3_BUCKET: z.string().optional(),
  AWS_S3_REGION: z.string().optional(),

  // Website Storefront Configuration (Payments, Contact Notifications, Auth Audience)
  ALLOW_DUMMY_PAYMENTS: z
    .string()
    .optional()
    .default("false")
    .transform((val) => val === "true"),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_SECURE: z
    .string()
    .optional()
    .default("false")
    .transform((val) => val === "true"),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  CONTACT_RECEIVER_EMAIL: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  CONTACT_EMAIL: z.string().optional(),
  RESEND_FROM_EMAIL: z.string().optional(),
});

export type AppConfig = z.infer<typeof envSchema>;
