import { z } from "zod";

export const addWishlistItemSchema = z.object({
  body: z
    .object({
      productId: z.string().trim().optional(),
      slug: z.string().trim().optional(),
    })
    .refine((data) => Boolean(data.productId || data.slug), {
      message: "Either productId or slug must be provided",
      path: ["productId"],
    }),
});

export const deleteWishlistItemSchema = z.object({
  params: z.object({
    productId: z.string().trim().min(1, "Product identifier is required"),
  }),
});

export const mergeWishlistSchema = z.object({
  body: z.object({
    productIds: z
      .array(z.string().trim().min(1, "Product identifier cannot be empty"))
      .min(1, "productIds array cannot be empty")
      .max(100, "Cannot merge more than 100 products at once"),
  }),
});

export type AddWishlistItemInput = z.infer<typeof addWishlistItemSchema>;
export type DeleteWishlistItemInput = z.infer<typeof deleteWishlistItemSchema>;
export type MergeWishlistInput = z.infer<typeof mergeWishlistSchema>;
