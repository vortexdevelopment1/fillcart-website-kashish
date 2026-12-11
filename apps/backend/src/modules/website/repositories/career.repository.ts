import type { PrismaClient,  WebsiteCareerApplication  } from "../../../database/generated/client/client.js";
import { careerOpenings } from "../data/careerOpeningsData.js";

export type CareerOpening = (typeof careerOpenings)[number];

export interface CreateCareerApplicationData {
  fullName: string;
  email: string;
  phone: string;
  jobTitle?: string | null;
  department?: string | null;
  experience?: string | null;
  resumeName?: string | null;
  resumeUrl?: string | null;
  coverNote?: string | null;
}

export class CareerRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findOpenings({ department, q }: { department?: string; q?: string } = {}): CareerOpening[] {
    let list = [...careerOpenings];

    if (department && department !== "All") {
      list = list.filter(
        (job) => job.department.toLowerCase() === department.toLowerCase()
      );
    }

    if (q) {
      const query = q.toLowerCase();
      list = list.filter(
        (job) =>
          job.title.toLowerCase().includes(query) ||
          job.department.toLowerCase().includes(query) ||
          job.location.toLowerCase().includes(query) ||
          job.description.toLowerCase().includes(query)
      );
    }

    return list;
  }

  async createApplication({
    fullName,
    email,
    phone,
    jobTitle,
    department,
    experience,
    resumeName,
    resumeUrl,
    coverNote,
  }: CreateCareerApplicationData): Promise<WebsiteCareerApplication> {
    return this.prisma.websiteCareerApplication.create({
      data: {
        fullName,
        email,
        phone,
        jobTitle: jobTitle || null,
        department: department || null,
        experience: experience || null,
        resumeName: resumeName || null,
        resumeUrl: resumeUrl || null,
        coverNote: coverNote || null,
        status: "NEW",
      },
    });
  }
}
