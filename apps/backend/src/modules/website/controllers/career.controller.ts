import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { CareerService } from "../services/career.service.js";
import type {
  CreateCareerApplicationInput,
  GetCareerOpeningsQueryInput,
} from "@fillcart/validations";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createCareerController(prisma: PrismaClient) {
  const careerService = new CareerService(prisma);

  const getCareerOpenings = asyncHandler(async (req: Request, res: Response) => {
    const validated = req.validated as GetCareerOpeningsQueryInput | undefined;
    const query = validated?.query || {};
    const data = careerService.getOpenings(query);

    res.status(200).json({
      success: true,
      data,
    });
  });

  const createCareerApplication = asyncHandler(async (req: Request, res: Response) => {
    const { body } = req.validated as CreateCareerApplicationInput;
    const data = await careerService.submitApplication(body);

    res.status(201).json({
      success: true,
      data,
    });
  });

  return {
    getCareerOpenings,
    createCareerApplication,
  };
}
