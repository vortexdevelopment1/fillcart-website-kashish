import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { OfferService } from "../services/offer.service.js";
import type { GetOffersInput } from "@fillcart/validations";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createOfferController(prisma: PrismaClient) {
  const offerService = new OfferService(prisma);

  const getOffers = asyncHandler(async (req: Request, res: Response) => {
    const validated = req.validated as GetOffersInput | undefined;
    const offers = await offerService.getOffers({
      type: validated?.query?.type,
    });

    res.json({
      success: true,
      data: offers,
    });
  });

  return {
    getOffers,
  };
}
