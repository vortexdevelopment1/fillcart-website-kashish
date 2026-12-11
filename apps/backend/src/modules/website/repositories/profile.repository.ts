import type { PrismaClient,  WebsiteCustomerProfile  } from "../../../database/generated/client/client.js";

export interface UpdateProfileData {
  fullName?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
}

export class ProfileRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getProfile(userId: string): Promise<WebsiteCustomerProfile> {
    let profile = await this.prisma.websiteCustomerProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      profile = await this.prisma.websiteCustomerProfile.create({
        data: { userId },
      });
    }

    return profile;
  }

  async updateProfile(userId: string, data: UpdateProfileData): Promise<WebsiteCustomerProfile> {
    return this.prisma.websiteCustomerProfile.upsert({
      where: { userId },
      update: {
        fullName: data.fullName !== undefined ? data.fullName : undefined,
        phone: data.phone !== undefined ? (data.phone || null) : undefined,
        avatarUrl: data.avatarUrl !== undefined ? (data.avatarUrl || null) : undefined,
      },
      create: {
        userId,
        fullName: data.fullName || null,
        phone: data.phone || null,
        avatarUrl: data.avatarUrl || null,
      },
    });
  }
}
