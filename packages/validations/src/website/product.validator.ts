import { z } from "zod";

export const getProductsSchema = z.object({
  query: z
    .object({
      category: z.string().trim().optional(),
      store: z.string().trim().optional(),
      brand: z.string().trim().optional(),
      subcategory: z.string().trim().optional(),
      inStock: z
        .preprocess((val) => {
          if (val === "true" || val === true) return true;
          if (val === "false" || val === false) return false;
          return undefined;
        }, z.boolean().optional()),
      minPrice: z.coerce.number().min(0, "minPrice cannot be negative").optional(),
      maxPrice: z.coerce.number().min(0, "maxPrice cannot be negative").optional(),
      q: z.string().trim().optional(),
      sort: z
        .enum(["popular", "price_asc", "price_desc", "discount", "rating"])
        .default("popular"),
      page: z.coerce.number().int().min(1, "Page must be at least 1").default(1),
      limit: z.coerce.number().int().min(1, "Limit must be at least 1").max(50, "Limit cannot exceed 50").default(20),
    })
    .passthrough(),
});

export const getProductParamsSchema = z.object({
  params: z.object({
    slug: z.string().trim().min(1, "Product slug is required"),
  }),
});

export type GetProductsInput = z.infer<typeof getProductsSchema>;
export type GetProductParamsInput = z.infer<typeof getProductParamsSchema>;
