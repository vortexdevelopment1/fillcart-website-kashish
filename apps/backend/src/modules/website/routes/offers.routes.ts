import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router } from "express";
import { createOfferController } from "../controllers/offer.controller.js";
import { validate } from "../middlewares/validate.js";
import { getOffersSchema } from "@fillcart/validations";

export function createOfferRouter(deps: { prisma: PrismaClient }): Router {
  const { prisma } = deps;
  const offerRouter = Router();
  const { getOffers } = createOfferController(prisma);

  offerRouter.get("/", validate(getOffersSchema), getOffers);

  return offerRouter;
}
