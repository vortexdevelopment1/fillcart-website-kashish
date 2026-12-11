import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { HomeService } from "../services/home.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createHomeController(prisma: PrismaClient) {
  const homeService = new HomeService(prisma);

  const getHome = asyncHandler(async (_req: Request, res: Response) => {
    const data = await homeService.getHomeData();
    res.json({
      success: true,
      data,
    });
  });

  return {
    getHome,
  };
}
