import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router } from "express";
import { createFaqController } from "../controllers/faq.controller.js";
import { validate } from "../middlewares/validate.js";
import { getFaqsQuerySchema } from "@fillcart/validations";

export function createFaqsRouter(deps: { prisma: PrismaClient }): Router {
  const { prisma } = deps;
  const faqsRouter = Router();
  const { getFaqs } = createFaqController(prisma);

  faqsRouter.get("/", validate(getFaqsQuerySchema), getFaqs);

  return faqsRouter;
}
