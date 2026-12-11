import type { PrismaClient } from "../../../database/generated/client/client.js";
import { ProfileRepository, type UpdateProfileData } from "../repositories/profile.repository.js";
import type { UpdateProfileInput } from "@fillcart/validations";
import { serialize } from "../utils/serialize.js";

export type ProfileUpdatePayload = UpdateProfileInput["body"] | UpdateProfileData;

export class ProfileService {
  private readonly profileRepo: ProfileRepository;

  constructor(prisma: PrismaClient) {
    this.profileRepo = new ProfileRepository(prisma);
  }

  async getProfile(userId: string): Promise<unknown> {
    const profile = await this.profileRepo.getProfile(userId);
    return serialize(profile);
  }

  async updateProfile(userId: string, data: ProfileUpdatePayload): Promise<unknown> {
    const profile = await this.profileRepo.updateProfile(userId, data);
    return serialize(profile);
  }
}
