import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router } from "express";
import { createPartnerController } from "../controllers/partner.controller.js";
import { validate } from "../middlewares/validate.js";
import { rateLimit } from "../middlewares/rateLimit.js";
import {
  createVendorApplicationSchema,
  createRiderApplicationSchema,
} from "@fillcart/validations";

export function createPartnersRouter(deps: { prisma: PrismaClient }): Router {
  const { prisma } = deps;
  const partnersRouter = Router();
  const { createVendorApplication, createRiderApplication } = createPartnerController(prisma);

  partnersRouter.post(
    "/vendor-applications",
    rateLimit({ windowMs: 10 * 60 * 1000, max: 5, message: "Too many vendor applications. Please try again later." }),
    validate(createVendorApplicationSchema),
    createVendorApplication
  );

  partnersRouter.post(
    "/rider-applications",
    rateLimit({ windowMs: 10 * 60 * 1000, max: 5, message: "Too many rider applications. Please try again later." }),
    validate(createRiderApplicationSchema),
    createRiderApplication
  );

  return partnersRouter;
}
