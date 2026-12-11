import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { FaqService, type FaqFilters } from "../services/faq.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createFaqController(prisma: PrismaClient) {
  const faqService = new FaqService(prisma);

  const getFaqs = asyncHandler(async (req: Request, res: Response) => {
    const validated = req.validated as { query?: FaqFilters } | undefined;
    const query = validated?.query || {};
    const data = faqService.getFaqs(query);

    res.status(200).json({
      success: true,
      data,
    });
  });

  return {
    getFaqs,
  };
}
