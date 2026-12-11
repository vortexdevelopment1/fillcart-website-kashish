import type { ErrorRequestHandler, Request } from "express";
import { AppError } from "../../../errors/app-error.js";
import { getLogger } from "../../../utils/logger.js";

const PRISMA_CODE_RE = /^P\d{4}$/;

interface HttpLikeError {
  name?: string;
  code?: string;
  statusCode?: number;
  message?: string;
  stack?: string;
}

/**
 * Website storefront error handler preserving the { success: false, error: { code, message } }
 * contract expected by apiClient.js while using Central Backend AppError, Pino logging, and Prisma mapping.
 */
export const websiteErrorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  const logger = getLogger();
  const requestId =
    (req as Request & { id?: string }).id ||
    (res.getHeader("x-request-id") as string) ||
    "unknown";

  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error({ err, requestId }, `Website error: ${err.message}`);
    } else {
      logger.warn({ code: err.code, statusCode: err.statusCode, requestId }, `Website client error: ${err.message}`);
    }

    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        requestId,
        ...(err.details && err.details.length > 0 ? { details: err.details } : {}),
      },
    });
    return;
  }

  const likeErr = (err ?? {}) as HttpLikeError;
  const isPrismaError =
    Boolean(likeErr.name && String(likeErr.name).startsWith("Prisma")) ||
    (typeof likeErr.code === "string" && PRISMA_CODE_RE.test(likeErr.code));

  if (isPrismaError && !likeErr.statusCode) {
    const isUnavailable =
      likeErr.code === "P1001" ||
      likeErr.code === "P1002" ||
      likeErr.name === "PrismaClientInitializationError";
    const statusCode = isUnavailable ? 503 : 500;
    const code = isUnavailable ? "DATABASE_UNAVAILABLE" : "DATABASE_ERROR";
    const message = isUnavailable
      ? "Database service is temporarily unavailable"
      : "A database error occurred";

    logger.error({ err, requestId, prismaCode: likeErr.code }, "Website Prisma error");
    res.status(statusCode).json({
      success: false,
      error: { code, message, requestId },
    });
    return;
  }

  const statusCode = likeErr.statusCode || (res.statusCode !== 200 ? res.statusCode : 500);
  const code = likeErr.code || (statusCode === 404 ? "NOT_FOUND" : "INTERNAL_ERROR");
  const message =
    statusCode >= 500 ? "An unexpected error occurred" : likeErr.message || "Request failed";

  if (statusCode >= 500) {
    logger.error({ err, requestId }, `Unhandled website error [${req.method} ${req.originalUrl}]`);
  }

  res.status(statusCode).json({
    success: false,
    error: { code, message, requestId },
  });
};
