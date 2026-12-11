import type { PrismaClient } from "../../../database/generated/client/client.js";
import {
  AddressRepository,
  type AddressCreateData,
  type AddressUpdateData,
} from "../repositories/address.repository.js";
import { ApiError } from "../utils/ApiError.js";
import { serialize } from "../utils/serialize.js";

export type AddressCreatePayload = AddressCreateData;
export type AddressUpdatePayload = AddressUpdateData;

export class AddressService {
  private readonly addressRepo: AddressRepository;

  constructor(prisma: PrismaClient) {
    this.addressRepo = new AddressRepository(prisma);
  }

  async getAddresses(userId: string): Promise<unknown[]> {
    const addresses = await this.addressRepo.findAll(userId);
    return addresses.map(serialize);
  }

  async createAddress(userId: string, data: AddressCreatePayload): Promise<unknown> {
    const address = await this.addressRepo.create(userId, data);
    return serialize(address);
  }

  async updateAddress(id: string, userId: string, data: AddressUpdatePayload): Promise<unknown> {
    const existing = await this.addressRepo.findById(id, userId);
    if (!existing) {
      throw new ApiError(404, "Address not found", "NOT_FOUND");
    }

    const updated = await this.addressRepo.update(id, userId, data);
    return serialize(updated);
  }

  async deleteAddress(id: string, userId: string): Promise<{ message: string }> {
    const existing = await this.addressRepo.findById(id, userId);
    if (!existing) {
      throw new ApiError(404, "Address not found", "NOT_FOUND");
    }

    await this.addressRepo.delete(id, userId);
    return { message: "Address deleted successfully" };
  }

  async setDefault(id: string, userId: string): Promise<unknown> {
    const existing = await this.addressRepo.findById(id, userId);
    if (!existing) {
      throw new ApiError(404, "Address not found", "NOT_FOUND");
    }

    const updated = await this.addressRepo.setDefault(id, userId);
    return serialize(updated);
  }
}
