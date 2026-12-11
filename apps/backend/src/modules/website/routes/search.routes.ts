import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router } from "express";
import { createSearchController } from "../controllers/search.controller.js";
import { validate } from "../middlewares/validate.js";
import { searchQuerySchema, searchSuggestionsQuerySchema } from "@fillcart/validations";

export function createSearchRouter(deps: { prisma: PrismaClient }): Router {
  const { prisma } = deps;
  const searchRouter = Router();
  const { searchCatalog, searchSuggestions } = createSearchController(prisma);

  searchRouter.get("/suggestions", validate(searchSuggestionsQuerySchema), searchSuggestions);
  searchRouter.get("/", validate(searchQuerySchema), searchCatalog);

  return searchRouter;
}
