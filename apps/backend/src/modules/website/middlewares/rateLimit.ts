import type { RequestHandler } from "express";

export interface RateLimitOptions {
  windowMs?: number;
  max?: number;
  message?: string;
}

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

/**
 * In-memory IP rate limiter middleware.
 * Limits an IP to a specified number of requests within a rolling window.
 */
export function rateLimit({
  windowMs = 10 * 60 * 1000,
  max = 5,
  message = "Too many requests. Please try again later.",
}: RateLimitOptions = {}): RequestHandler {
  const ipRequests = new Map<string, RateLimitEntry>();

  // Periodic cleanup of expired entries
  setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of ipRequests.entries()) {
      if (now > entry.resetTime) {
        ipRequests.delete(ip);
      }
    }
  }, 5 * 60 * 1000).unref();

  return (req, res, next) => {
    const forwardedFor = req.headers["x-forwarded-for"];
    const forwardedIp =
      typeof forwardedFor === "string"
        ? forwardedFor.split(",")[0]?.trim()
        : Array.isArray(forwardedFor)
        ? forwardedFor[0]?.trim()
        : undefined;
    const ip =
      req.ip ||
      forwardedIp ||
      req.socket?.remoteAddress ||
      "unknown-ip";

    const now = Date.now();
    const record = ipRequests.get(ip);

    if (!record || now > record.resetTime) {
      ipRequests.set(ip, {
        count: 1,
        resetTime: now + windowMs,
      });
      return next();
    }

    if (record.count >= max) {
      return res.status(429).json({
        success: false,
        error: {
          code: "RATE_LIMITED",
          message,
        },
      });
    }

    record.count++;
    next();
  };
}
