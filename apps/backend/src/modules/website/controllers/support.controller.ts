import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { SupportService } from "../services/support.service.js";
import type { CreateSupportMessageInput } from "@fillcart/validations";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createSupportController(prisma: PrismaClient) {
  const supportService = new SupportService(prisma);

  const createSupportMessage = asyncHandler(async (req: Request, res: Response) => {
    const { body } = req.validated as CreateSupportMessageInput;
    const data = await supportService.submitSupportMessage(body);

    res.status(201).json({
      success: true,
      data,
    });
  });

  return {
    createSupportMessage,
  };
}
