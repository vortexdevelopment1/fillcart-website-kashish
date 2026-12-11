import { z } from "zod";

export const createPrescriptionSchema = z.object({
  body: z.object({
    fileName: z
      .string({ error: (issue) => (issue.input === undefined ? "File name is required" : undefined) })
      .trim()
      .min(1, "File name cannot be empty")
      .max(255, "File name is too long"),
    fileUrl: z
      .string({ error: (issue) => (issue.input === undefined ? "File URL is required" : undefined) })
      .trim()
      .url("File URL must be a valid URL")
      .refine((url) => url.startsWith("https://"), {
        message: "File URL must be a secure HTTPS URL",
      }),
    fileType: z
      .string({ error: (issue) => (issue.input === undefined ? "File type is required" : undefined) })
      .trim()
      .toLowerCase()
      .refine((type) => ["jpg", "jpeg", "png", "pdf"].includes(type), {
        message: "Allowed file types are: jpg, jpeg, png, pdf",
      }),
    patientName: z
      .string()
      .trim()
      .max(100, "Patient name cannot exceed 100 characters")
      .optional(),
    doctorName: z
      .string()
      .trim()
      .max(100, "Doctor name cannot exceed 100 characters")
      .optional(),
    notes: z
      .string()
      .trim()
      .max(500, "Notes cannot exceed 500 characters")
      .optional(),
  }),
});

export const uploadPrescriptionSchema = z.object({
  body: z.object({
    fileName: z
      .string({ error: (issue) => (issue.input === undefined ? "File name is required" : undefined) })
      .trim()
      .min(1, "File name cannot be empty")
      .max(255, "File name is too long"),
    fileType: z
      .string()
      .trim()
      .toLowerCase()
      .refine((type) => ["jpg", "jpeg", "png", "pdf"].includes(type), {
        message: "Allowed file types are: jpg, jpeg, png, pdf",
      })
      .optional(),
    fileDataBase64: z
      .string({ error: (issue) => (issue.input === undefined ? "File content is required" : undefined) })
      .trim()
      .min(1, "File content cannot be empty"),
    patientName: z
      .string()
      .trim()
      .max(100, "Patient name cannot exceed 100 characters")
      .optional(),
    doctorName: z
      .string()
      .trim()
      .max(100, "Doctor name cannot exceed 100 characters")
      .optional(),
    notes: z
      .string()
      .trim()
      .max(500, "Notes cannot exceed 500 characters")
      .optional(),
  }),
});

export const prescriptionIdParamSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1, "Prescription ID is required"),
  }),
});

export type CreatePrescriptionInput = z.infer<typeof createPrescriptionSchema>;
export type UploadPrescriptionInput = z.infer<typeof uploadPrescriptionSchema>;
export type PrescriptionIdParamInput = z.infer<typeof prescriptionIdParamSchema>;
