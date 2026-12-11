import type { PrismaClient } from "../../../database/generated/client/client.js";
import { CareerRepository, type CareerOpening } from "../repositories/career.repository.js";
import type {
  CreateCareerApplicationInput,
  GetCareerOpeningsQueryInput,
} from "@fillcart/validations";

export type CareerOpeningsFilters = NonNullable<GetCareerOpeningsQueryInput["query"]>;
export type CareerApplicationPayload = CreateCareerApplicationInput["body"];

export interface SubmitApplicationResult {
  id: string;
  message: string;
}

export class CareerService {
  private readonly careerRepo: CareerRepository;

  constructor(prisma: PrismaClient) {
    this.careerRepo = new CareerRepository(prisma);
  }

  getOpenings(filters: CareerOpeningsFilters = {}): CareerOpening[] {
    return this.careerRepo.findOpenings(filters);
  }

  async submitApplication(payload: CareerApplicationPayload): Promise<SubmitApplicationResult> {
    // Honeypot check: If bot filled honeypot, return early without saving
    if (payload.honeypot || payload._hp) {
      return { id: "spam-filtered", message: "Application submitted successfully" };
    }

    const fullName = (payload.fullName || payload.name) ?? "";
    const record = await this.careerRepo.createApplication({
      fullName,
      email: payload.email,
      phone: payload.phone,
      jobTitle: payload.jobTitle || payload.jobId,
      department: payload.department,
      experience: payload.experience,
      resumeName: payload.resumeName,
      resumeUrl: payload.resumeUrl,
      coverNote: payload.coverNote,
    });

    return {
      id: record.id,
      message: "Application submitted successfully",
    };
  }
}
