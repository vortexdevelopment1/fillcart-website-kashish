import type { PrismaClient } from "../../../database/generated/client/client.js";

export interface CreateAddressData {
  label?: string;
  recipientName?: string | null;
  phone?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  latitude?: number | null;
  longitude?: number | null;
  isDefault?: boolean;
}

export class CustomerAddressRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async ensureCustomerProfileId(userId: string): Promise<string> {
    const profile = await this.prisma.customerProfile.upsert({
      where: { userId },
      create: { userId, settings: { create: {} } },
      update: {},
      select: { id: true },
    });
    return profile.id;
  }

  async listByCustomerId(customerId: string) {
    return this.prisma.customerAddress.findMany({
      where: { customerId },
      orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
    });
  }

  async findByIdForCustomer(addressId: string, customerId: string) {
    return this.prisma.customerAddress.findFirst({
      where: { id: addressId, customerId },
    });
  }

  async create(customerId: string, data: CreateAddressData) {
    return this.prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.customerAddress.updateMany({
          where: { customerId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.customerAddress.create({
        data: {
          customerId,
          label: data.label ?? "Home",
          recipientName: data.recipientName ?? null,
          phone: data.phone ?? null,
          addressLine1: data.addressLine1,
          addressLine2: data.addressLine2 ?? null,
          landmark: data.landmark ?? null,
          city: data.city,
          state: data.state,
          postalCode: data.postalCode,
          country: data.country ?? "India",
          latitude: data.latitude ?? null,
          longitude: data.longitude ?? null,
          isDefault: data.isDefault ?? false,
        },
      });
    });
  }

  async update(addressId: string, customerId: string, data: Partial<CreateAddressData>) {
    return this.prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.customerAddress.updateMany({
          where: { customerId, isDefault: true, id: { not: addressId } },
          data: { isDefault: false },
        });
      }

      return tx.customerAddress.update({
        where: { id: addressId },
        data,
      });
    });
  }

  async delete(addressId: string) {
    return this.prisma.customerAddress.delete({
      where: { id: addressId },
    });
  }

  async setDefault(addressId: string, customerId: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.customerAddress.updateMany({
        where: { customerId, isDefault: true },
        data: { isDefault: false },
      });

      return tx.customerAddress.update({
        where: { id: addressId },
        data: { isDefault: true },
      });
    });
  }

  async findActiveStoresCount() {
    return this.prisma.store.count({
      where: { isOnline: true },
    });
  }
}
