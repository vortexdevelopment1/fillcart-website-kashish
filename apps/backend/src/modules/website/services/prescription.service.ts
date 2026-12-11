import type { PrismaClient } from "../../../database/generated/client/client.js";
import path from "node:path";
import { PrescriptionRepository } from "../repositories/prescription.repository.js";
import { cloudinaryStorage } from "./storage/cloudinaryStorage.js";
import type { CreatePrescriptionInput, UploadPrescriptionInput } from "@fillcart/validations";
import { ApiError } from "../utils/ApiError.js";
import { serialize } from "../utils/serialize.js";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  pdf: "application/pdf",
};

export type CreatePrescriptionPayload = CreatePrescriptionInput["body"];
export type UploadPrescriptionPayload = UploadPrescriptionInput["body"];

export interface PrescriptionFileResult {
  externalUrl: string;
  fileName: string;
  fileType: string;
}

function hasValidMagicBytes(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 4) return false;
  if (ext === "pdf") {
    return buffer.subarray(0, 4).toString("ascii") === "%PDF";
  }
  if (ext === "png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (ext === "jpg" || ext === "jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  return false;
}

export class PrescriptionService {
  private readonly prescriptionRepo: PrescriptionRepository;

  constructor(prisma: PrismaClient) {
    this.prescriptionRepo = new PrescriptionRepository(prisma);
  }

  async getPrescriptions(userId: string): Promise<unknown> {
    const list = await this.prescriptionRepo.findAll(userId);
    return serialize(list);
  }

  async getPrescriptionById(userId: string, id: string): Promise<unknown> {
    const prescription = await this.prescriptionRepo.findById(id, userId);
    if (!prescription) {
      throw new ApiError(404, "Prescription not found", "NOT_FOUND");
    }
    return serialize(prescription);
  }

  async createPrescription(userId: string, data: CreatePrescriptionPayload): Promise<unknown> {
    const count = await this.prescriptionRepo.countByUserId(userId);
    if (count >= 20) {
      throw new ApiError(
        400,
        "Maximum limit of 20 prescriptions per user reached. Please remove older prescriptions before adding new ones.",
        "PRESCRIPTION_LIMIT_REACHED"
      );
    }

    if (!data.fileUrl || !data.fileUrl.startsWith("https://")) {
      throw new ApiError(400, "Prescription file URL must be a valid secure HTTPS link", "INVALID_FILE_URL");
    }

    const created = await this.prescriptionRepo.create(userId, {
      fileName: data.fileName.trim(),
      fileUrl: data.fileUrl.trim(),
      fileType: data.fileType.trim().toLowerCase(),
      patientName: data.patientName ? data.patientName.trim() : null,
      doctorName: data.doctorName ? data.doctorName.trim() : null,
      notes: data.notes ? data.notes.trim() : null,
    });

    return serialize(created);
  }

  async uploadPrescription(userId: string, data: UploadPrescriptionPayload): Promise<unknown> {
    const count = await this.prescriptionRepo.countByUserId(userId);
    if (count >= 20) {
      throw new ApiError(
        400,
        "Maximum limit of 20 prescriptions per user reached. Please remove older prescriptions before uploading new ones.",
        "PRESCRIPTION_LIMIT_REACHED"
      );
    }

    const rawFileName = data.fileName.trim();
    const extFromName = path.extname(rawFileName).replace(/^\./, "").toLowerCase();
    const fileType = (data.fileType || extFromName || "").trim().toLowerCase();
    if (!["jpg", "jpeg", "png", "pdf"].includes(fileType)) {
      throw new ApiError(
        400,
        "Unsupported file format. Allowed formats: JPG, PNG, PDF.",
        "UNSUPPORTED_FILE_TYPE"
      );
    }

    let base64Payload = data.fileDataBase64.trim();
    const dataUriMatch = /^data:([^;]+);base64,(.+)$/i.exec(base64Payload);
    if (dataUriMatch?.[2]) {
      base64Payload = dataUriMatch[2];
    }

    const buffer = Buffer.from(base64Payload, "base64");
    if (!buffer || buffer.length === 0) {
      throw new ApiError(400, "Uploaded file is empty or invalid.", "INVALID_FILE_DATA");
    }
    if (buffer.length > MAX_UPLOAD_BYTES) {
      throw new ApiError(400, "Prescription file size must not exceed 10 MB.", "FILE_TOO_LARGE");
    }
    if (!hasValidMagicBytes(buffer, fileType)) {
      throw new ApiError(
        400,
        "File content does not match the allowed JPG, PNG, or PDF format.",
        "INVALID_FILE_SIGNATURE"
      );
    }

    const mimeType = MIME_BY_EXT[fileType] || "application/octet-stream";
    const uploaded = await cloudinaryStorage.upload(buffer, mimeType, rawFileName);

    try {
      const created = await this.prescriptionRepo.create(userId, {
        fileName: rawFileName,
        fileUrl: uploaded.url,
        publicId: uploaded.publicId,
        resourceType: uploaded.resourceType,
        fileType,
        patientName: data.patientName ? data.patientName.trim() : null,
        doctorName: data.doctorName ? data.doctorName.trim() : null,
        notes: data.notes ? data.notes.trim() : null,
      });
      return serialize(created);
    } catch (err) {
      await cloudinaryStorage.delete(uploaded.publicId, uploaded.resourceType).catch(() => {});
      throw err;
    }
  }

  async getPrescriptionFile(userId: string, id: string): Promise<PrescriptionFileResult> {
    const prescription = await this.prescriptionRepo.findById(id, userId);
    if (!prescription) {
      throw new ApiError(404, "Prescription not found", "NOT_FOUND");
    }

    if (prescription.publicId) {
      const signedUrl = cloudinaryStorage.getSignedUrl(
        prescription.publicId,
        prescription.resourceType
      );
      return {
        externalUrl: signedUrl,
        fileName: prescription.fileName,
        fileType: prescription.fileType,
      };
    }

    return {
      externalUrl: prescription.fileUrl || "",
      fileName: prescription.fileName,
      fileType: prescription.fileType,
    };
  }

  async deletePrescription(userId: string, id: string): Promise<{ message: string }> {
    const existing = await this.prescriptionRepo.findById(id, userId);
    if (!existing) {
      throw new ApiError(404, "Prescription not found", "NOT_FOUND");
    }

    if (existing.publicId) {
      await cloudinaryStorage.delete(existing.publicId, existing.resourceType);
    }

    await this.prescriptionRepo.delete(id, userId);

    return { message: "Prescription deleted successfully" };
  }
}
