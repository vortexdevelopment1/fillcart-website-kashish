import { z } from "zod";

export const createNewsletterSubscriptionSchema = z.object({
  body: z.object({
    email: z
      .string({ error: (issue) => (issue.input === undefined ? "Email is required" : undefined) })
      .trim()
      .email("Invalid email address")
      .max(150, "Email cannot exceed 150 characters"),
    honeypot: z.string().optional(),
    _hp: z.string().optional(),
  }),
});

export type CreateNewsletterSubscriptionInput = z.infer<typeof createNewsletterSubscriptionSchema>;
