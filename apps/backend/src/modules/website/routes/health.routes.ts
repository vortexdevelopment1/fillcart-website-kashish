import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router } from "express";
import { createHealthController } from "../controllers/health.controller.js";

export function createHealthRouter(deps: { prisma: PrismaClient }): Router {
  const { prisma } = deps;
  const healthRouter = Router();
  const healthController = createHealthController();

  healthRouter.get("/", healthController.getHealth);

  return healthRouter;
}
