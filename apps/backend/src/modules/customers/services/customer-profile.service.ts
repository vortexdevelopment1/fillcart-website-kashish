import { NotFoundError } from "../../../errors/app-error.js";
import { ERROR_CODES } from "../../../constants/error-codes.js";
import type { CustomerProfileRepository } from "../repositories/customer-profile.repository.js";

export interface UpdateCustomerProfileInput {
  fullName?: string;
  phone?: string | null;
  avatarUrl?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
}

export interface UpdateCustomerSettingsInput {
  pushNotifications?: boolean;
  emailNotifications?: boolean;
  smsNotifications?: boolean;
  orderUpdates?: boolean;
  promotions?: boolean;
  darkMode?: boolean;
  language?: string;
}

export class CustomerProfileService {
  constructor(private readonly repo: CustomerProfileRepository) {}

  async getProfile(userId: string) {
    const user = await this.repo.findUserWithProfile(userId);
    if (!user) {
      throw new NotFoundError("Customer not found", ERROR_CODES.NOT_FOUND);
    }

    const profile = user.customerProfile ?? (await this.repo.ensureProfile(userId));

    return {
      userId: user.id,
      customerId: profile.id,
      email: user.displayEmail ?? user.emailNormalized,
      fullName: user.fullName,
      phone: user.phone,
      status: user.status,
      avatarUrl: profile.avatarUrl,
      dateOfBirth: profile.dateOfBirth,
      gender: profile.gender,
      createdAt: user.createdAt,
    };
  }

  async updateProfile(userId: string, input: UpdateCustomerProfileInput) {
    const parsedDob =
      input.dateOfBirth === undefined
        ? undefined
        : input.dateOfBirth === null
          ? null
          : new Date(input.dateOfBirth);

    const { user, profile } = await this.repo.updateProfile(userId, {
      fullName: input.fullName,
      phone: input.phone,
      avatarUrl: input.avatarUrl,
      dateOfBirth: parsedDob,
      gender: input.gender,
    });

    return {
      userId: user.id,
      customerId: profile.id,
      email: user.displayEmail ?? user.emailNormalized,
      fullName: user.fullName,
      phone: user.phone,
      status: user.status,
      avatarUrl: profile.avatarUrl,
      dateOfBirth: profile.dateOfBirth,
      gender: profile.gender,
    };
  }

  async deactivateAccount(userId: string) {
    await this.repo.deactivateAccount(userId);
    return { deactivated: true };
  }

  async getSettings(userId: string) {
    return this.repo.getSettings(userId);
  }

  async updateSettings(userId: string, input: UpdateCustomerSettingsInput) {
    return this.repo.updateSettings(userId, input);
  }
}
