import type { PrismaClient,  WebsiteAddress  } from "../../../database/generated/client/client.js";

export interface AddressCreateData {
  label?: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  pincode: string;
  isDefault?: boolean;
}

export type AddressUpdateData = Partial<AddressCreateData>;

export class AddressRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll(userId: string): Promise<WebsiteAddress[]> {
    return this.prisma.websiteAddress.findMany({
      where: { userId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
  }

  async findById(id: string, userId: string): Promise<WebsiteAddress | null> {
    return this.prisma.websiteAddress.findFirst({
      where: { id, userId },
    });
  }

  async create(userId: string, data: AddressCreateData): Promise<WebsiteAddress> {
    const isFirstAddress = await this.countByUserId(userId).then((c) => c === 0);
    const shouldBeDefault = data.isDefault || isFirstAddress;

    return this.prisma.$transaction(async (tx) => {
      if (shouldBeDefault) {
        await tx.websiteAddress.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.websiteAddress.create({
        data: {
          userId,
          label: data.label || "Home",
          fullName: data.fullName,
          phone: data.phone,
          line1: data.line1,
          line2: data.line2 || null,
          landmark: data.landmark || null,
          city: data.city,
          state: data.state,
          pincode: data.pincode,
          isDefault: shouldBeDefault,
        },
      });
    });
  }

  async countByUserId(userId: string): Promise<number> {
    return this.prisma.websiteAddress.count({ where: { userId } });
  }

  async update(id: string, userId: string, data: AddressUpdateData): Promise<WebsiteAddress> {
    return this.prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.websiteAddress.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.websiteAddress.update({
        where: { id },
        data: {
          ...data,
          line2: data.line2 !== undefined ? (data.line2 || null) : undefined,
          landmark: data.landmark !== undefined ? (data.landmark || null) : undefined,
        },
      });
    });
  }

  async delete(id: string, userId: string): Promise<WebsiteAddress | null> {
    const existing = await this.prisma.websiteAddress.findFirst({ where: { id, userId } });
    if (!existing) return null;

    await this.prisma.websiteAddress.delete({ where: { id } });

    // If deleted address was default, promote next address if any
    if (existing.isDefault) {
      const nextAddr = await this.prisma.websiteAddress.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" },
      });
      if (nextAddr) {
        await this.prisma.websiteAddress.update({
          where: { id: nextAddr.id },
          data: { isDefault: true },
        });
      }
    }
    return existing;
  }

  async setDefault(id: string, userId: string): Promise<WebsiteAddress> {
    return this.prisma.$transaction(async (tx) => {
      await tx.websiteAddress.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });

      return tx.websiteAddress.update({
        where: { id },
        data: { isDefault: true },
      });
    });
  }
}
