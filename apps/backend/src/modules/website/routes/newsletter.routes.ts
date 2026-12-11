import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router } from "express";
import { createNewsletterController } from "../controllers/newsletter.controller.js";
import { validate } from "../middlewares/validate.js";
import { rateLimit } from "../middlewares/rateLimit.js";
import { createNewsletterSubscriptionSchema } from "@fillcart/validations";

export function createNewsletterRouter(deps: { prisma: PrismaClient }): Router {
  const { prisma } = deps;
  const newsletterRouter = Router();
  const { subscribeNewsletter } = createNewsletterController(prisma);

  newsletterRouter.post(
    "/subscribe",
    rateLimit({ windowMs: 10 * 60 * 1000, max: 5, message: "Too many newsletter subscriptions. Please try again later." }),
    validate(createNewsletterSubscriptionSchema),
    subscribeNewsletter
  );

  return newsletterRouter;
}
