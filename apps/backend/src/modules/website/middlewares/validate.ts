import type { Request, RequestHandler } from "express";
import type { ZodType } from "@fillcart/validations";

/**
 * Validates { body, query, params } with Zod v4 schemas from @fillcart/validations,
 * populates req.validated plus Express 5 normalized req.body/query/params,
 * and returns { success: false, error: { code: "VALIDATION_ERROR", message } } on failure.
 */
export const validate =
  (schema: ZodType): RequestHandler =>
  (req, res, next) => {
    try {
      const parsed = schema.safeParse({
        body: req.body,
        query: req.query,
        params: req.params,
      });

      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: issue?.message || "Invalid request payload",
          },
        });
        return;
      }

      const data = parsed.data as {
        body?: unknown;
        query?: unknown;
        params?: unknown;
      };
      req.validated = data;
      if (data.body !== undefined) req.body = data.body;
      if (data.query !== undefined) {
        Object.defineProperty(req, "query", {
          value: data.query,
          writable: true,
          enumerable: true,
          configurable: true,
        });
      }
      if (data.params !== undefined) {
        req.params = data.params as Request["params"];
      }
      next();
    } catch (err) {
      next(err);
    }
  };
