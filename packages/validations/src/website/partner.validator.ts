import { z } from "zod";

export const createVendorApplicationSchema = z.object({
  body: z.object({
    storeName: z
      .string({ error: (issue) => (issue.input === undefined ? "Store name is required" : undefined) })
      .trim()
      .min(2, "Store name must be at least 2 characters")
      .max(150, "Store name cannot exceed 150 characters"),
    ownerName: z
      .string({ error: (issue) => (issue.input === undefined ? "Owner / Contact person name is required" : undefined) })
      .trim()
      .min(2, "Owner name must be at least 2 characters")
      .max(100, "Owner name cannot exceed 100 characters"),
    phone: z
      .string({ error: (issue) => (issue.input === undefined ? "Mobile phone number is required" : undefined) })
      .trim()
      .regex(/^\+?[0-9\s-]{7,15}$/, "Phone must contain between 7 and 15 digits"),
    email: z
      .string({ error: (issue) => (issue.input === undefined ? "Email address is required" : undefined) })
      .trim()
      .email("Invalid email address"),
    category: z.string().trim().max(100).optional(),
    city: z
      .string({ error: (issue) => (issue.input === undefined ? "City is required" : undefined) })
      .trim()
      .min(2, "City must be at least 2 characters")
      .max(100),
    address: z
      .string({ error: (issue) => (issue.input === undefined ? "Complete shop address is required" : undefined) })
      .trim()
      .min(5, "Address must be at least 5 characters")
      .max(300, "Address cannot exceed 300 characters"),
    honeypot: z.string().optional(),
    _hp: z.string().optional(),
  }),
});

export const createRiderApplicationSchema = z.object({
  body: z.object({
    fullName: z
      .string({ error: (issue) => (issue.input === undefined ? "Full name is required" : undefined) })
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(100, "Full name cannot exceed 100 characters"),
    phone: z
      .string({ error: (issue) => (issue.input === undefined ? "Mobile phone number is required" : undefined) })
      .trim()
      .regex(/^\+?[0-9\s-]{7,15}$/, "Phone must contain between 7 and 15 digits"),
    email: z
      .string({ error: (issue) => (issue.input === undefined ? "Email address is required" : undefined) })
      .trim()
      .email("Invalid email address"),
    city: z
      .string({ error: (issue) => (issue.input === undefined ? "City is required" : undefined) })
      .trim()
      .min(2, "City must be at least 2 characters")
      .max(100),
    vehicleType: z
      .string({ error: (issue) => (issue.input === undefined ? "Vehicle type is required" : undefined) })
      .trim()
      .min(2)
      .max(50),
    hasLicense: z
      .string({ error: (issue) => (issue.input === undefined ? "License status is required" : undefined) })
      .trim()
      .min(2)
      .max(50),
    honeypot: z.string().optional(),
    _hp: z.string().optional(),
  }),
});

export type CreateVendorApplicationInput = z.infer<typeof createVendorApplicationSchema>;
export type CreateRiderApplicationInput = z.infer<typeof createRiderApplicationSchema>;
