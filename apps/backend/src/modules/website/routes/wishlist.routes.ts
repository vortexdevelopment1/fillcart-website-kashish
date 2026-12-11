import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router, type RequestHandler } from "express";
import { createWishlistController } from "../controllers/wishlist.controller.js";
import { validate } from "../middlewares/validate.js";
import {
  addWishlistItemSchema,
  deleteWishlistItemSchema,
  mergeWishlistSchema,
} from "@fillcart/validations";

export function createWishlistRouter(deps: { prisma: PrismaClient; authenticateCustomer: RequestHandler }): Router {
  const { prisma, authenticateCustomer } = deps;
  const wishlistRouter = Router();
  const { getWishlist, addWishlistItem, removeWishlistItem, mergeWishlist } = createWishlistController(prisma);

  // All wishlist endpoints require customer authentication
  wishlistRouter.use(authenticateCustomer);

  wishlistRouter.get("/", getWishlist);
  wishlistRouter.post("/items", validate(addWishlistItemSchema), addWishlistItem);
  wishlistRouter.delete("/items/:productId", validate(deleteWishlistItemSchema), removeWishlistItem);
  wishlistRouter.post("/merge", validate(mergeWishlistSchema), mergeWishlist);

  return wishlistRouter;
}
