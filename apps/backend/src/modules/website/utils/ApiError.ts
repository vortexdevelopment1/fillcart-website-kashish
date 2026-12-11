import { AppError } from "../../../errors/app-error.js";
import type { ErrorCode } from "../../../constants/error-codes.js";

/**
 * Website domain error extending Central Backend's AppError so HTTP status,
 * structured error codes, and operational error classification integrate cleanly.
 */
export class ApiError extends AppError {
  constructor(statusCode: number, message: string, code = "INTERNAL_ERROR") {
    super(message, statusCode, code as ErrorCode);
    this.name = "ApiError";
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}
