import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { WishlistService } from "../services/wishlist.service.js";
import type {
  AddWishlistItemInput,
  DeleteWishlistItemInput,
  MergeWishlistInput,
} from "@fillcart/validations";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createWishlistController(prisma: PrismaClient) {
  const wishlistService = new WishlistService(prisma);

  const getWishlist = asyncHandler(async (req: Request, res: Response) => {
    const data = await wishlistService.getWishlist(req.customerAuth!.userId);
    res.status(200).json({ success: true, data });
  });

  const addWishlistItem = asyncHandler(async (req: Request, res: Response) => {
    const { body } = req.validated as AddWishlistItemInput;
    const data = await wishlistService.addItem(req.customerAuth!.userId, body);
    res.status(201).json({ success: true, data });
  });

  const removeWishlistItem = asyncHandler(async (req: Request, res: Response) => {
    const { params } = req.validated as DeleteWishlistItemInput;
    const data = await wishlistService.removeItem(req.customerAuth!.userId, params.productId);
    res.status(200).json({ success: true, data });
  });

  const mergeWishlist = asyncHandler(async (req: Request, res: Response) => {
    const { body } = req.validated as MergeWishlistInput;
    const data = await wishlistService.mergeWishlist(req.customerAuth!.userId, body.productIds);
    res.status(200).json({ success: true, data });
  });

  return {
    getWishlist,
    addWishlistItem,
    removeWishlistItem,
    mergeWishlist,
  };
}
