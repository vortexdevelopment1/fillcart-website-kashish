import { z } from "zod";
import { paginationQuerySchema } from "../common.js";

export const dateRangeQuerySchema = z.object({
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

export const listEarningsTransactionsQuerySchema = paginationQuerySchema.extend({
  type: z.enum(["all", "EARNINGS", "ADJUSTMENT", "REFUND"]).default("all"),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

export const listSettlementsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(["all", "SETTLED", "PROCESSING", "FAILED"]).default("all"),
});

export const createWithdrawalRequestSchema = z.object({
  amount: z.number().min(500, "Minimum withdrawal amount is ₹500").max(500000),
  bankAccountId: z.string().uuid(),
  idempotencyKey: z.string().min(8).max(100).optional(),
});

export const analyticsDateRangeQuerySchema = z.object({
  dateRange: z
    .enum(["today", "yesterday", "last_7_days", "last_30_days", "this_month", "this_year"])
    .default("last_7_days"),
  metric: z.enum(["revenue", "orders"]).default("revenue"),
});

export const analyticsPagedQuerySchema = paginationQuerySchema.merge(analyticsDateRangeQuerySchema);

export const dashboardQuerySchema = z.object({
  period: z.enum(["today", "yesterday", "last_7_days", "last_30_days"]).default("today"),
});
