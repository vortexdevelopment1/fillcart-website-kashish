import { z } from "zod";

export const applyCouponSchema = z.object({
  body: z.object({
    code: z
      .string({ error: (issue) => (issue.input === undefined ? "Coupon code is required" : undefined) })
      .trim()
      .min(1, "Coupon code cannot be empty")
      .max(50, "Coupon code is too long"),
  }),
});

export type ApplyCouponInput = z.infer<typeof applyCouponSchema>;
