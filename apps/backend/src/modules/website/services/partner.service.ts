import type { PrismaClient } from "../../../database/generated/client/client.js";
import { PartnerRepository } from "../repositories/partner.repository.js";
import type {
  CreateRiderApplicationInput,
  CreateVendorApplicationInput,
} from "@fillcart/validations";

export type VendorApplicationPayload = CreateVendorApplicationInput["body"];
export type RiderApplicationPayload = CreateRiderApplicationInput["body"];

export interface PartnerSubmitResult {
  id: string;
  message: string;
}

export class PartnerService {
  private readonly partnerRepo: PartnerRepository;

  constructor(prisma: PrismaClient) {
    this.partnerRepo = new PartnerRepository(prisma);
  }

  async submitVendorApplication(payload: VendorApplicationPayload): Promise<PartnerSubmitResult> {
    if (payload.honeypot || payload._hp) {
      return { id: "spam-filtered", message: "Vendor application submitted successfully" };
    }

    const record = await this.partnerRepo.createApplication({
      partnerType: "VENDOR",
      fullName: payload.ownerName,
      phone: payload.phone,
      email: payload.email,
      city: payload.city,
      storeName: payload.storeName,
      category: payload.category,
      address: payload.address,
    });

    return {
      id: record.id,
      message: "Vendor application submitted successfully",
    };
  }

  async submitRiderApplication(payload: RiderApplicationPayload): Promise<PartnerSubmitResult> {
    if (payload.honeypot || payload._hp) {
      return { id: "spam-filtered", message: "Rider application submitted successfully" };
    }

    const record = await this.partnerRepo.createApplication({
      partnerType: "RIDER",
      fullName: payload.fullName,
      phone: payload.phone,
      email: payload.email,
      city: payload.city,
      vehicleType: payload.vehicleType,
      hasLicense: payload.hasLicense,
    });

    return {
      id: record.id,
      message: "Rider application submitted successfully",
    };
  }
}
