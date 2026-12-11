import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { NewsletterService } from "../services/newsletter.service.js";
import type { CreateNewsletterSubscriptionInput } from "@fillcart/validations";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createNewsletterController(prisma: PrismaClient) {
  const newsletterService = new NewsletterService(prisma);

  const subscribeNewsletter = asyncHandler(async (req: Request, res: Response) => {
    const { body } = req.validated as CreateNewsletterSubscriptionInput;
    const data = await newsletterService.subscribe(body);

    res.status(201).json({
      success: true,
      data,
    });
  });

  return {
    subscribeNewsletter,
  };
}
