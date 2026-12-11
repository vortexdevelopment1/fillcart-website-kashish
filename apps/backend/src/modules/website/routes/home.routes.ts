import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router } from "express";
import { createHomeController } from "../controllers/home.controller.js";

export function createHomeRouter(deps: { prisma: PrismaClient }): Router {
  const { prisma } = deps;
  const homeRouter = Router();
  const { getHome } = createHomeController(prisma);

  homeRouter.get("/", getHome);

  return homeRouter;
}
