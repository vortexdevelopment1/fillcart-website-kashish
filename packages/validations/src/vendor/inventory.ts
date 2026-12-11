import { z } from "zod";
import { paginationQuerySchema } from "../common.js";

export const listVendorProductsQuerySchema = paginationQuerySchema.extend({
  filter: z.enum(["all", "in_stock", "low_stock"]).default("all"),
  q: z.string().trim().max(100).optional(),
});

export const productVariantInputSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    sku: z.string().trim().max(60).optional(),
    mrp: z.number().positive(),
    sellingPrice: z.number().positive(),
    stock: z.number().int().min(0).default(0),
  })
  .refine((data) => data.sellingPrice <= data.mrp, {
    message: "Variant selling price cannot exceed MRP",
    path: ["sellingPrice"],
  });

export const createOrUpdateProductSchema = z
  .object({
    name: z.string().trim().min(2).max(150),
    brand: z.string().trim().max(80).optional(),
    sku: z.string().trim().min(1).max(60).optional(),
    barcode: z.string().trim().max(64).optional(),
    category: z.string().trim().min(1).max(80),
    subCategory: z.string().trim().min(1).max(80),
    unitPackSize: z.string().trim().min(1).max(60),
    mrp: z.number().positive(),
    sellingPrice: z.number().positive(),
    gstRate: z.number().int().min(0).max(28),
    stockQuantity: z.number().int().min(0),
    lowStockThreshold: z.number().int().min(0).default(10),
    expiryDate: z.string().datetime().optional(),
    isAvailable: z.boolean().default(true),
    images: z.array(z.string().url()).max(10).default([]),
    variants: z.array(productVariantInputSchema).max(20).optional(),
  })
  .refine((data) => data.sellingPrice <= data.mrp, {
    message: "Selling price cannot exceed MRP",
    path: ["sellingPrice"],
  });

export const updateProductStatusSchema = z.object({
  isAvailable: z.boolean(),
});

export const adjustProductStockSchema = z
  .object({
    adjustmentType: z.enum(["ADD", "REDUCE", "CORRECT"]),
    quantity: z.number().int().min(0).max(100000),
    reason: z.string().trim().min(2).max(150),
    expiryDate: z.string().datetime().optional(),
  })
  .refine(
    (data) => data.adjustmentType === "CORRECT" || data.quantity >= 1,
    {
      message: "Quantity must be at least 1 for ADD or REDUCE adjustments",
      path: ["quantity"],
    }
  );

export const bulkStockUpdateSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        newQuantity: z.number().int().min(0).max(100000),
      })
    )
    .min(1)
    .max(200),
  note: z.string().trim().max(100).optional(),
});

export const stockHistoryQuerySchema = paginationQuerySchema.extend({
  period: z.enum(["7d", "30d", "90d", "all"]).default("30d"),
});

export const updateInventoryAlertSettingsSchema = z.object({
  productId: z.string().uuid().optional(),
  lowStockAlertEnabled: z.boolean(),
  lowStockThreshold: z.number().int().min(0).max(10000),
  expiryAlertEnabled: z.boolean(),
  notifyBeforeDays: z.number().int().min(1).max(90),
});
