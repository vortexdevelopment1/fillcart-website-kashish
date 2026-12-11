import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { SearchService } from "../services/search.service.js";
import type {
  SearchQueryInput,
  SearchSuggestionsQueryInput,
} from "@fillcart/validations";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createSearchController(prisma: PrismaClient) {
  const searchService = new SearchService(prisma);

  const searchCatalog = asyncHandler(async (req: Request, res: Response) => {
    const { query } = req.validated as SearchQueryInput;
    const { q, limit, category, store } = query;
    const result = await searchService.searchAll({ q, limit, category, store });

    res.status(200).json({
      success: true,
      data: result,
    });
  });

  const searchSuggestions = asyncHandler(async (req: Request, res: Response) => {
    const { query } = req.validated as SearchSuggestionsQueryInput;
    const result = await searchService.getSuggestions(query.q);

    res.status(200).json({
      success: true,
      data: result,
    });
  });

  return {
    searchCatalog,
    searchSuggestions,
  };
}
