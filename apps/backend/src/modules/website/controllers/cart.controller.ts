import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { CartService } from "../services/cart.service.js";
import type {
  AddCartItemInput,
  DeleteCartItemInput,
  MergeCartInput,
  UpdateCartItemInput,
} from "@fillcart/validations";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createCartController(prisma: PrismaClient) {
  const cartService = new CartService(prisma);

  const getCart = asyncHandler(async (req: Request, res: Response) => {
    const data = await cartService.getCart(req.customerAuth!.userId);
    res.status(200).json({ success: true, data });
  });

  const addCartItem = asyncHandler(async (req: Request, res: Response) => {
    const { body } = req.validated as AddCartItemInput;
    const data = await cartService.addItem(req.customerAuth!.userId, body);
    res.status(200).json({ success: true, data });
  });

  const updateCartItem = asyncHandler(async (req: Request, res: Response) => {
    const { params, body } = req.validated as UpdateCartItemInput;
    const data = await cartService.updateItem(req.customerAuth!.userId, params.itemId, body.quantity);
    res.status(200).json({ success: true, data });
  });

  const removeCartItem = asyncHandler(async (req: Request, res: Response) => {
    const { params } = req.validated as DeleteCartItemInput;
    const data = await cartService.removeItem(req.customerAuth!.userId, params.itemId);
    res.status(200).json({ success: true, data });
  });

  const clearCart = asyncHandler(async (req: Request, res: Response) => {
    const data = await cartService.clearCart(req.customerAuth!.userId);
    res.status(200).json({ success: true, data });
  });

  const mergeCart = asyncHandler(async (req: Request, res: Response) => {
    const { body } = req.validated as MergeCartInput;
    const data = await cartService.mergeCart(req.customerAuth!.userId, body.items);
    res.status(200).json({ success: true, data });
  });

  return {
    getCart,
    addCartItem,
    updateCartItem,
    removeCartItem,
    clearCart,
    mergeCart,
  };
}
