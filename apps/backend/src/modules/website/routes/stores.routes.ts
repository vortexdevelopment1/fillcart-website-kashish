import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router } from "express";
import { createStoreController } from "../controllers/store.controller.js";
import { validate } from "../middlewares/validate.js";
import {
  getStoresSchema,
  getStoreParamsSchema,
} from "@fillcart/validations";

export function createStoreRouter(deps: { prisma: PrismaClient }): Router {
  const { prisma } = deps;
  const storeRouter = Router();
  const { getStores, getStoreBySlug } = createStoreController(prisma);

  storeRouter.get("/", validate(getStoresSchema), getStores);
  storeRouter.get("/:slug", validate(getStoreParamsSchema), getStoreBySlug);

  return storeRouter;
}
