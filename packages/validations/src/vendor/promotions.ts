import { z } from "zod";
import { paginationQuerySchema } from "../common.js";

export const listPromotionsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(["all", "ACTIVE", "SCHEDULED", "EXPIRED", "PAUSED"]).default("all"),
});

export const applicableTargetsQuerySchema = z.object({
  type: z.enum(["categories", "products"]).default("categories"),
  search: z.string().trim().max(100).optional(),
});

export const createOrUpdatePromotionSchema = z
  .object({
    promotionType: z.enum([
      "PERCENTAGE_FLAT",
      "BUY_X_GET_Y",
      "COMBO",
      "ORDER_VALUE",
      "FLASH_DEAL",
    ]),
    offerName: z.string().trim().min(2).max(120),
    discountType: z.enum(["PERCENTAGE", "FLAT"]),
    discountValue: z.number().positive(),
    applicableOn: z.enum(["ALL_PRODUCTS", "CATEGORIES", "PRODUCTS"]),
    categoryIds: z.array(z.string().min(1)).default([]),
    productIds: z.array(z.string().uuid()).default([]),
    startDate: z.string().datetime(),
    endDate: z.string().datetime(),
  })
  .refine((data) => new Date(data.endDate) >= new Date(data.startDate), {
    message: "End date must be on or after start date",
    path: ["endDate"],
  })
  .refine(
    (data) => data.discountType !== "PERCENTAGE" || data.discountValue <= 100,
    {
      message: "Percentage discount cannot exceed 100%",
      path: ["discountValue"],
    }
  )
  .refine(
    (data) => data.applicableOn !== "CATEGORIES" || data.categoryIds.length > 0,
    {
      message: "At least one category must be selected",
      path: ["categoryIds"],
    }
  )
  .refine(
    (data) => data.applicableOn !== "PRODUCTS" || data.productIds.length > 0,
    {
      message: "At least one product must be selected",
      path: ["productIds"],
    }
  );

export const updatePromotionStatusSchema = z.object({
  status: z.enum(["ACTIVE", "PAUSED"]),
});
