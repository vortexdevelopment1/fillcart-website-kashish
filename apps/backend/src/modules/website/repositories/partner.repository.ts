import { type PrismaClient,  Prisma, type WebsitePartnerApplication  } from "../../../database/generated/client/client.js";

export interface CreatePartnerApplicationData {
  partnerType: string;
  fullName: string;
  phone: string;
  email?: string | null;
  city: string;
  storeName?: string | null;
  category?: string | null;
  address?: string | null;
  vehicleType?: string | null;
  hasLicense?: string | null;
  extraDetails?: Prisma.InputJsonValue | null;
}

export class PartnerRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createApplication(data: CreatePartnerApplicationData): Promise<WebsitePartnerApplication> {
    const {
      partnerType,
      fullName,
      phone,
      email,
      city,
      storeName,
      category,
      address,
      vehicleType,
      hasLicense,
      extraDetails,
    } = data;

    return this.prisma.websitePartnerApplication.create({
      data: {
        partnerType,
        fullName,
        phone,
        email: email || null,
        city,
        storeName: storeName || null,
        category: category || null,
        address: address || null,
        vehicleType: vehicleType || null,
        hasLicense: hasLicense || null,
        extraDetails: extraDetails ?? Prisma.DbNull,
        status: "NEW",
      },
    });
  }
}
