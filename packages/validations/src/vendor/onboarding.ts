import { z } from "zod";
import { normalizedEmailSchema, normalizedPhoneSchema } from "../auth.js";

export const vendorUploadFolderSchema = z.enum([
  "store-photos",
  "aadhaar",
  "business-documents",
  "products",
  "avatars",
]);

export const vendorUploadRequestSchema = z.object({
  folder: vendorUploadFolderSchema,
  fileName: z.string().min(1).max(180),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
  base64Data: z
    .string()
    .min(8)
    .max(10 * 1024 * 1024), // bounded base64 payload (~7.5MB binary cap)
});

export const businessInfoRequestSchema = z.object({
  storeName: z.string().trim().min(2).max(120),
  ownerFullName: z.string().trim().min(2).max(100),
  contactNumber: normalizedPhoneSchema.optional(),
  categoryIds: z.array(z.string().min(1)).min(1),
  subCategoryIds: z.array(z.string().min(1)).min(1),
});

export const storeDetailsRequestSchema = z.object({
  shopAddress: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(80),
  pinCode: z.string().regex(/^\d{6}$/, "Pin code must be 6 digits"),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  shopPhotoUrl: z.string().url(),
  isOnline: z.boolean().default(true),
});

export const panKycRequestSchema = z.object({
  panNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, "PAN must be in standard 10-character format (ABCDE1234F)"),
});

export const aadhaarSendOtpRequestSchema = z.object({
  aadhaarNumber: z.string().regex(/^\d{12}$/, "Aadhaar number must be exactly 12 digits"),
  frontImageUrl: z.string().url(),
  backImageUrl: z.string().url(),
});

export const aadhaarVerifyOtpRequestSchema = z.object({
  challengeId: z.string().min(1),
  aadhaarNumber: z.string().regex(/^\d{12}$/, "Aadhaar number must be exactly 12 digits"),
  otp: z.string().regex(/^\d{6}$/, "Aadhaar OTP must be 6 digits"),
});

export const businessDocumentTypeSchema = z.enum([
  "GUMASTA",
  "FSSAI",
  "GST",
  "ELECTRICITY_BILL",
]);

export const shopOwnershipTypeSchema = z.enum(["OWNER", "RENT"]);

export const businessDocumentsRequestSchema = z
  .object({
    documentType: businessDocumentTypeSchema,
    ownershipType: shopOwnershipTypeSchema.optional(),
    fileUrl: z.string().url(),
    fileKey: z.string().min(1).max(300).optional(),
    fileName: z.string().min(1).max(180).optional(),
  })
  .refine(
    (data) => data.documentType !== "ELECTRICITY_BILL" || data.ownershipType !== undefined,
    {
      message: "ownershipType is required for ELECTRICITY_BILL",
      path: ["ownershipType"],
    }
  );

export const bankDetailsRequestSchema = z
  .object({
    bankName: z.string().trim().min(2).max(100),
    accountHolderName: z.string().trim().min(2).max(120),
    accountNumber: z.string().regex(/^\d{9,18}$/, "Account number must be 9-18 digits"),
    confirmAccountNumber: z.string().regex(/^\d{9,18}$/, "Confirm account number must be 9-18 digits"),
    ifscCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Invalid IFSC code format"),
  })
  .refine((data) => data.accountNumber === data.confirmAccountNumber, {
    message: "Account numbers do not match",
    path: ["confirmAccountNumber"],
  });

export const onboardingSubmitRequestSchema = z.object({
  agreedToTerms: z.literal(true),
});

export const updateStoreStatusRequestSchema = z.object({
  isOnline: z.boolean(),
});

export const updateVendorProfileSchema = z.object({
  ownerName: z.string().trim().min(2).max(100),
  storeName: z.string().trim().min(2).max(120),
  phone: normalizedPhoneSchema.optional(),
  email: normalizedEmailSchema.optional(),
  avatarUrl: z.string().url().optional(),
});

export const updateStoreBusinessDetailsSchema = z.object({
  shopName: z.string().trim().min(2).max(120),
  categoryIds: z.array(z.string().min(1)).min(1),
  subCategoryIds: z.array(z.string().min(1)).min(1),
  businessMobile: normalizedPhoneSchema.optional(),
  alternateMobile: normalizedPhoneSchema.optional().or(z.literal("")),
  businessEmail: normalizedEmailSchema.optional().or(z.literal("")),
});

export const updateNotificationPreferencesSchema = z.object({
  enableNotification: z.boolean().optional(),
  orders: z.boolean().optional(),
  payoutsAndEarnings: z.boolean().optional(),
  accountAndVerification: z.boolean().optional(),
  announcements: z.boolean().optional(),
});
