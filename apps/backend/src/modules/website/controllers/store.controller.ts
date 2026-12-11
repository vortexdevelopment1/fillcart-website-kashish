import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { StoreService, type GetStoresParams } from "../services/store.service.js";
import type { GetStoreParamsInput } from "@fillcart/validations";
import type { UserCoords } from "../utils/serialize.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createStoreController(prisma: PrismaClient) {
  const storeService = new StoreService(prisma);

  const getStores = asyncHandler(async (req: Request, res: Response) => {
    const validated = req.validated as { query?: GetStoresParams } | undefined;
    const { q, lat, lng, sort } = validated?.query || {};
    const stores = await storeService.getStores({ q, lat, lng, sort });

    res.json({
      success: true,
      data: stores,
    });
  });

  const getStoreBySlug = asyncHandler(async (req: Request, res: Response) => {
    const { params } = req.validated as GetStoreParamsInput;
    const { lat, lng } = (req.query || {}) as UserCoords;
    const store = await storeService.getStoreBySlug(params.slug, { lat, lng });

    res.json({
      success: true,
      data: store,
    });
  });

  return {
    getStores,
    getStoreBySlug,
  };
}
