import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { PartnerService } from "../services/partner.service.js";
import type {
  CreateRiderApplicationInput,
  CreateVendorApplicationInput,
} from "@fillcart/validations";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createPartnerController(prisma: PrismaClient) {
  const partnerService = new PartnerService(prisma);

  const createVendorApplication = asyncHandler(async (req: Request, res: Response) => {
    const { body } = req.validated as CreateVendorApplicationInput;
    const data = await partnerService.submitVendorApplication(body);

    res.status(201).json({
      success: true,
      data,
    });
  });

  const createRiderApplication = asyncHandler(async (req: Request, res: Response) => {
    const { body } = req.validated as CreateRiderApplicationInput;
    const data = await partnerService.submitRiderApplication(body);

    res.status(201).json({
      success: true,
      data,
    });
  });

  return {
    createVendorApplication,
    createRiderApplication,
  };
}
