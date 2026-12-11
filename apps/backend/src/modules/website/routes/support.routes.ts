import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router } from "express";
import { createSupportController } from "../controllers/support.controller.js";
import { validate } from "../middlewares/validate.js";
import { rateLimit } from "../middlewares/rateLimit.js";
import { createSupportMessageSchema } from "@fillcart/validations";

export function createSupportRouter(deps: { prisma: PrismaClient }): Router {
  const { prisma } = deps;
  const supportRouter = Router();
  const { createSupportMessage } = createSupportController(prisma);

  supportRouter.post(
    "/messages",
    rateLimit({ windowMs: 10 * 60 * 1000, max: 5, message: "Too many support messages. Please try again later." }),
    validate(createSupportMessageSchema),
    createSupportMessage
  );

  return supportRouter;
}
