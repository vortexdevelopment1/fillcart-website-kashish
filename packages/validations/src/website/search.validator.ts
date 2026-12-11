import { z } from "zod";

export const searchQuerySchema = z.object({
  query: z.object({
    q: z
      .string({ error: (issue) => (issue.input === undefined ? "Search query 'q' is required" : undefined) })
      .trim()
      .min(2, "Search query must be at least 2 characters")
      .max(100, "Search query cannot exceed 100 characters"),
    category: z.string().trim().optional(),
    store: z.string().trim().optional(),
    limit: z
      .coerce
      .number()
      .int()
      .min(1, "Limit must be at least 1")
      .max(50, "Limit cannot exceed 50")
      .default(8),
  }),
});

export const searchSuggestionsQuerySchema = z.object({
  query: z.object({
    q: z
      .string({ error: (issue) => (issue.input === undefined ? "Search query 'q' is required" : undefined) })
      .trim()
      .min(1, "Search query must be at least 1 character")
      .max(100, "Search query cannot exceed 100 characters"),
  }),
});

export type SearchQueryInput = z.infer<typeof searchQuerySchema>;
export type SearchSuggestionsQueryInput = z.infer<typeof searchSuggestionsQuerySchema>;
