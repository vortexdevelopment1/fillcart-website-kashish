import type { PrismaClient } from "../../../database/generated/client/client.js";

export class CustomerProfileRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findUserWithProfile(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        displayEmail: true,
        emailNormalized: true,
        fullName: true,
        phone: true,
        status: true,
        createdAt: true,
        customerProfile: {
          select: {
            id: true,
            avatarUrl: true,
            dateOfBirth: true,
            gender: true,
            createdAt: true,
            updatedAt: true,
            settings: true,
          },
        },
      },
    });
  }

  async ensureProfile(userId: string) {
    return this.prisma.customerProfile.upsert({
      where: { userId },
      create: {
        userId,
        settings: { create: {} },
      },
      update: {},
      include: { settings: true },
    });
  }

  async updateProfile(
    userId: string,
    data: {
      fullName?: string;
      phone?: string | null;
      avatarUrl?: string | null;
      dateOfBirth?: Date | null;
      gender?: string | null;
    }
  ) {
    const profile = await this.ensureProfile(userId);

    const [updatedUser, updatedProfile] = await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: {
          ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
          ...(data.phone !== undefined ? { phone: data.phone } : {}),
        },
        select: {
          id: true,
          displayEmail: true,
          emailNormalized: true,
          fullName: true,
          phone: true,
          status: true,
        },
      }),
      this.prisma.customerProfile.update({
        where: { id: profile.id },
        data: {
          ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
          ...(data.dateOfBirth !== undefined ? { dateOfBirth: data.dateOfBirth } : {}),
          ...(data.gender !== undefined ? { gender: data.gender } : {}),
        },
      }),
    ]);

    return { user: updatedUser, profile: updatedProfile };
  }

  async deactivateAccount(userId: string) {
    return this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { status: "DEACTIVATED" },
      }),
      this.prisma.sessionFamily.updateMany({
        where: { userId, isRevoked: false },
        data: { isRevoked: true, revokedAt: new Date() },
      }),
    ]);
  }

  async getSettings(userId: string) {
    const profile = await this.ensureProfile(userId);
    if (profile.settings) {
      return profile.settings;
    }
    return this.prisma.customerSettings.create({
      data: { customerId: profile.id },
    });
  }

  async updateSettings(
    userId: string,
    data: {
      pushNotifications?: boolean;
      emailNotifications?: boolean;
      smsNotifications?: boolean;
      orderUpdates?: boolean;
      promotions?: boolean;
      darkMode?: boolean;
      language?: string;
    }
  ) {
    const profile = await this.ensureProfile(userId);
    return this.prisma.customerSettings.upsert({
      where: { customerId: profile.id },
      create: {
        customerId: profile.id,
        ...data,
      },
      update: data,
    });
  }
}
