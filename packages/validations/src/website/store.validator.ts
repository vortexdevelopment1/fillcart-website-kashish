import { z } from "zod";

export const getStoresSchema = z.object({
  query: z
    .object({
      q: z.string().trim().optional(),
      lat: z.coerce.number().min(-90, "Latitude must be between -90 and 90").max(90).optional(),
      lng: z.coerce.number().min(-180, "Longitude must be between -180 and 180").max(180).optional(),
      sort: z.enum(["distance", "rating", "popular", "name"]).optional(),
    })
    .passthrough(),
});

export const getStoreParamsSchema = z.object({
  params: z.object({
    slug: z.string().trim().min(1, "Store slug is required"),
  }),
});

export type GetStoresInput = z.infer<typeof getStoresSchema>;
export type GetStoreParamsInput = z.infer<typeof getStoreParamsSchema>;
