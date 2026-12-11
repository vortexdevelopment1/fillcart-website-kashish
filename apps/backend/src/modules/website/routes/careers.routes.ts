import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router } from "express";
import { createCareerController } from "../controllers/career.controller.js";
import { validate } from "../middlewares/validate.js";
import { rateLimit } from "../middlewares/rateLimit.js";
import {
  createCareerApplicationSchema,
  getCareerOpeningsQuerySchema,
} from "@fillcart/validations";

export function createCareersRouter(deps: { prisma: PrismaClient }): Router {
  const { prisma } = deps;
  const careersRouter = Router();
  const { getCareerOpenings, createCareerApplication } = createCareerController(prisma);

  careersRouter.get("/openings", validate(getCareerOpeningsQuerySchema), getCareerOpenings);
  careersRouter.post(
    "/applications",
    rateLimit({ windowMs: 10 * 60 * 1000, max: 5, message: "Too many career applications. Please try again later." }),
    validate(createCareerApplicationSchema),
    createCareerApplication
  );

  return careersRouter;
}
