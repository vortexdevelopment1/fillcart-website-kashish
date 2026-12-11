import { z } from "zod";
import { paginationQuerySchema } from "../common.js";

export const vendorOrderStatusFilterSchema = z.enum([
  "all",
  "newOrder",
  "preparing",
  "riderAtStore",
  "completed",
  "cancelled",
]);

export const vendorOrderSortBySchema = z.enum([
  "newest",
  "oldest",
  "highest_value",
]);

export const listVendorOrdersQuerySchema = paginationQuerySchema.extend({
  status: vendorOrderStatusFilterSchema.default("all"),
  q: z.string().trim().max(100).optional(),
  sortBy: vendorOrderSortBySchema.default("newest"),
  categories: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined;
      return Array.isArray(val) ? val : val.split(",").map((s) => s.trim()).filter(Boolean);
    }),
  payment: z.enum(["PAID_ONLINE", "PAY_ON_DELIVERY"]).optional(),
});

export const acceptVendorOrderSchema = z.object({
  prepTimeMinutes: z.number().int().min(5).max(180),
});

export const rejectVendorOrderSchema = z.object({
  reason: z.string().trim().min(2).max(150),
  note: z.string().trim().max(500).optional(),
});

export const updateOrderPackingSchema = z
  .object({
    itemId: z.string().uuid().optional(),
    isPacked: z.boolean().optional(),
    selectAll: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.selectAll !== undefined ||
      (data.itemId !== undefined && data.isPacked !== undefined),
    {
      message: "Provide either selectAll or (itemId and isPacked)",
    }
  );

export const handoverOrderSchema = z.object({
  otp: z.string().regex(/^\d{4}$/, "Rider handover OTP must be exactly 4 digits"),
});

export const reportVendorIssueSchema = z.object({
  orderId: z.string().uuid().optional(),
  issueType: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(1500),
});
