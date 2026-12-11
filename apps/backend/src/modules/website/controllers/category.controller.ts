import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { CategoryService } from "../services/category.service.js";
import type { GetCategoriesInput, GetCategoryBySlugInput } from "@fillcart/validations";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createCategoryController(prisma: PrismaClient) {
  const categoryService = new CategoryService(prisma);

  const getCategories = asyncHandler(async (req: Request, res: Response) => {
    const validated = req.validated as GetCategoriesInput | undefined;
    const categories = await categoryService.getCategories({
      featured: validated?.query?.featured,
    });

    res.json({
      success: true,
      data: categories,
    });
  });

  const getCategoryBySlug = asyncHandler(async (req: Request, res: Response) => {
    const { params } = req.validated as GetCategoryBySlugInput;
    const category = await categoryService.getCategoryBySlug(params.slug);

    res.json({
      success: true,
      data: category,
    });
  });

  return {
    getCategories,
    getCategoryBySlug,
  };
}
