import { z } from "zod";

export const getCategoriesSchema = z.object({
  query: z
    .object({
      featured: z
        .enum(["true", "false"])
        .optional()
        .transform((val) => (val !== undefined ? val === "true" : undefined)),
    })
    .passthrough(),
});

export const getCategoryBySlugSchema = z.object({
  params: z.object({
    slug: z.string().trim().min(1, "Category slug is required"),
  }),
});

export type GetCategoriesInput = z.infer<typeof getCategoriesSchema>;
export type GetCategoryBySlugInput = z.infer<typeof getCategoryBySlugSchema>;
