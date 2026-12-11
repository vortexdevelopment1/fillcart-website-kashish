import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { ProductService, type GetProductsQuery } from "../services/product.service.js";
import type { GetProductParamsInput } from "@fillcart/validations";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createProductController(prisma: PrismaClient) {
  const productService = new ProductService(prisma);

  const getProducts = asyncHandler(async (req: Request, res: Response) => {
    const { query } = req.validated as { query: GetProductsQuery };
    const result = await productService.getProducts(query);

    res.json({
      success: true,
      data: result,
    });
  });

  const getProductBySlug = asyncHandler(async (req: Request, res: Response) => {
    const { params } = req.validated as GetProductParamsInput;
    const product = await productService.getProductBySlug(params.slug);

    res.json({
      success: true,
      data: product,
    });
  });

  return {
    getProducts,
    getProductBySlug,
  };
}
