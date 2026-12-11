import cors from "cors";
import type { RequestHandler } from "express";
import type { AppConfig } from "../config/env.schema.js";

const DEV_LOCAL_ORIGIN_REGEX =
  /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/;
const LOOPBACK_ORIGIN_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

/**
 * Creates CORS middleware configured with the validated origins.
 */
export function createCorsMiddleware(config: AppConfig): RequestHandler {
  const allowedOrigins = new Set(config.CORS_ORIGIN);

  return cors({
    origin: (origin, callback) => {
      // Allow non-browser requests (e.g. mobile apps, curl, server-to-server) with no origin header
      if (!origin) {
        callback(null, true);
        return;
      }

      // Check against validated allowlist, loopback origins (e.g. Flutter Web local dev),
      // and LAN dev origins in development mode.
      if (
        allowedOrigins.has(origin) ||
        LOOPBACK_ORIGIN_REGEX.test(origin) ||
        (config.NODE_ENV === "development" && DEV_LOCAL_ORIGIN_REGEX.test(origin))
      ) {
        callback(null, true);
      } else {
        // Disallow: do not return Access-Control-Allow-Origin header
        callback(null, false);
      }
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Accept", "x-request-id"],
    credentials: true,
  });
}
