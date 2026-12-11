import { Router, type RequestHandler } from "express";
import type { CartController } from "../controllers/cart.controller.js";

export function createCartRouter(
  controller: CartController,
  authenticateCustomer: RequestHandler
): Router {
  const router = Router();

  router.get("/coupons", controller.listCoupons);

  router.use("/cart", authenticateCustomer);
  router.get("/cart", controller.getCart);
  router.post("/cart/items", controller.addItem);
  router.patch("/cart/items/:itemId", controller.updateItem);
  router.delete("/cart/items/:itemId", controller.removeItem);
  router.delete("/cart", controller.clearCart);
  router.patch("/cart/delivery-slot", controller.setDeliverySlot);
  router.post("/cart/coupon", controller.applyCoupon);
  router.delete("/cart/coupon", controller.removeCoupon);

  return router;
}
