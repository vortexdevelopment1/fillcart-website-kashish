import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { ProfileService, type ProfileUpdatePayload } from "../services/profile.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createProfileController(prisma: PrismaClient) {
  const profileService = new ProfileService(prisma);

  const getProfile = asyncHandler(async (req: Request, res: Response) => {
    const data = await profileService.getProfile(req.customerAuth!.userId);
    res.status(200).json({ success: true, data });
  });

  const updateProfile = asyncHandler(async (req: Request, res: Response) => {
    const { body } = req.validated as { body: ProfileUpdatePayload };
    const data = await profileService.updateProfile(req.customerAuth!.userId, body);
    res.status(200).json({ success: true, data });
  });

  return {
    getProfile,
    updateProfile,
  };
}
