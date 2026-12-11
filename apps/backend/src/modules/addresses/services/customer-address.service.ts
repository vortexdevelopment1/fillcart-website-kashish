import { BadRequestError, NotFoundError } from "../../../errors/app-error.js";
import { ERROR_CODES } from "../../../constants/error-codes.js";
import type {
  CreateAddressData,
  CustomerAddressRepository,
} from "../repositories/customer-address.repository.js";

export class CustomerAddressService {
  constructor(private readonly repo: CustomerAddressRepository) {}

  async listAddresses(userId: string) {
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    return this.repo.listByCustomerId(customerId);
  }

  async createAddress(userId: string, input: CreateAddressData) {
    if (!input.addressLine1 || !input.city || !input.state || !input.postalCode) {
      throw new BadRequestError(
        "addressLine1, city, state, and postalCode are required",
        ERROR_CODES.VALIDATION_ERROR
      );
    }
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    return this.repo.create(customerId, input);
  }

  async updateAddress(userId: string, addressId: string, input: Partial<CreateAddressData>) {
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    const existing = await this.repo.findByIdForCustomer(addressId, customerId);
    if (!existing) {
      throw new NotFoundError("Address not found", ERROR_CODES.NOT_FOUND);
    }
    return this.repo.update(addressId, customerId, input);
  }

  async deleteAddress(userId: string, addressId: string) {
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    const existing = await this.repo.findByIdForCustomer(addressId, customerId);
    if (!existing) {
      throw new NotFoundError("Address not found", ERROR_CODES.NOT_FOUND);
    }
    await this.repo.delete(addressId);
    return { deleted: true };
  }

  async setDefaultAddress(userId: string, addressId: string) {
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    const existing = await this.repo.findByIdForCustomer(addressId, customerId);
    if (!existing) {
      throw new NotFoundError("Address not found", ERROR_CODES.NOT_FOUND);
    }
    return this.repo.setDefault(addressId, customerId);
  }

  async checkServiceability(latitude?: number, longitude?: number) {
    if (typeof latitude !== "number" || typeof longitude !== "number") {
      throw new BadRequestError(
        "latitude and longitude must be numbers",
        ERROR_CODES.VALIDATION_ERROR
      );
    }
    const activeStores = await this.repo.findActiveStoresCount();
    return {
      serviceable: activeStores > 0,
      latitude,
      longitude,
      nearbyStoresCount: activeStores,
    };
  }
}
