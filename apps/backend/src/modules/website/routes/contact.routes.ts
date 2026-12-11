import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router } from "express";
import { createContactController } from "../controllers/contact.controller.js";
import { validate } from "../middlewares/validate.js";
import { rateLimit } from "../middlewares/rateLimit.js";
import { createContactSchema } from "@fillcart/validations";

export function createContactRouter(deps: { prisma: PrismaClient }): Router {
  const { prisma } = deps;
  const contactRouter = Router();
  const { createContact } = createContactController(prisma);

  contactRouter.post(
    "/",
    rateLimit({ windowMs: 10 * 60 * 1000, max: 5 }),
    validate(createContactSchema),
    createContact
  );

  return contactRouter;
}
