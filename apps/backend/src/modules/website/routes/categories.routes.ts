import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router } from "express";
import { createCategoryController } from "../controllers/category.controller.js";
import { validate } from "../middlewares/validate.js";
import {
  getCategoriesSchema,
  getCategoryBySlugSchema,
} from "@fillcart/validations";

export function createCategoryRouter(deps: { prisma: PrismaClient }): Router {
  const { prisma } = deps;
  const categoryRouter = Router();
  const { getCategories, getCategoryBySlug } = createCategoryController(prisma);

  categoryRouter.get("/", validate(getCategoriesSchema), getCategories);
  categoryRouter.get("/:slug", validate(getCategoryBySlugSchema), getCategoryBySlug);

  return categoryRouter;
}
