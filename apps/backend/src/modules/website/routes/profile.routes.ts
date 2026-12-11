import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router, type RequestHandler } from "express";
import { createProfileController } from "../controllers/profile.controller.js";
import { validate } from "../middlewares/validate.js";
import { updateProfileSchema } from "@fillcart/validations";

export function createProfileRouter(deps: { prisma: PrismaClient; authenticateCustomer: RequestHandler }): Router {
  const { prisma, authenticateCustomer } = deps;
  const profileRouter = Router();
  const { getProfile, updateProfile } = createProfileController(prisma);

  // All profile endpoints require customer authentication
  profileRouter.use(authenticateCustomer);

  profileRouter.get("/", getProfile);
  profileRouter.patch("/", validate(updateProfileSchema), updateProfile);

  return profileRouter;
}
