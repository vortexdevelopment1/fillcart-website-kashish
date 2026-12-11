import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router, type RequestHandler } from "express";
import { createCartController } from "../controllers/cart.controller.js";
import { validate } from "../middlewares/validate.js";
import {
  addCartItemSchema,
  updateCartItemSchema,
  deleteCartItemSchema,
  mergeCartSchema,
} from "@fillcart/validations";

export function createCartRouter(deps: { prisma: PrismaClient; authenticateCustomer: RequestHandler }): Router {
  const { prisma, authenticateCustomer } = deps;
  const cartRouter = Router();
  const { getCart, addCartItem, updateCartItem, removeCartItem, clearCart, mergeCart } = createCartController(prisma);

  // All cart endpoints require customer authentication
  cartRouter.use(authenticateCustomer);

  cartRouter.get("/", getCart);
  cartRouter.post("/items", validate(addCartItemSchema), addCartItem);
  cartRouter.patch("/items/:itemId", validate(updateCartItemSchema), updateCartItem);
  cartRouter.delete("/items/:itemId", validate(deleteCartItemSchema), removeCartItem);
  cartRouter.delete("/", clearCart);
  cartRouter.post("/merge", validate(mergeCartSchema), mergeCart);

  return cartRouter;
}
