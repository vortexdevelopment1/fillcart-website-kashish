import type { PrismaClient,  WebsitePrescription, Prisma  } from "../../../database/generated/client/client.js";

export interface CreatePrescriptionData {
  fileName: string;
  fileUrl: string;
  publicId?: string | null;
  resourceType?: string | null;
  fileType: string;
  patientName?: string | null;
  doctorName?: string | null;
  notes?: string | null;
}

export class PrescriptionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll(userId: string): Promise<WebsitePrescription[]> {
    return this.prisma.websitePrescription.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  }

  async findById(id: string, userId: string): Promise<WebsitePrescription | null> {
    return this.prisma.websitePrescription.findFirst({
      where: { id, userId },
    });
  }

  async countByUserId(userId: string): Promise<number> {
    return this.prisma.websitePrescription.count({
      where: { userId },
    });
  }

  async create(userId: string, data: CreatePrescriptionData): Promise<WebsitePrescription> {
    return this.prisma.websitePrescription.create({
      data: {
        userId,
        fileName: data.fileName,
        fileUrl: data.fileUrl,
        publicId: data.publicId || null,
        resourceType: data.resourceType || null,
        fileType: data.fileType,
        patientName: data.patientName || null,
        doctorName: data.doctorName || null,
        notes: data.notes || null,
        status: "PENDING",
      },
    });
  }

  async delete(id: string, userId: string): Promise<Prisma.BatchPayload> {
    return this.prisma.websitePrescription.deleteMany({
      where: { id, userId },
    });
  }
}
