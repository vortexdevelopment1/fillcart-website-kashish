import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router, type RequestHandler } from "express";
import { createOrderController } from "../controllers/order.controller.js";
import { validate } from "../middlewares/validate.js";
import {
  createOrderSchema,
  getOrdersQuerySchema,
  orderIdParamSchema,
  cancelOrderSchema,
} from "@fillcart/validations";

export function createOrderRouter(deps: { prisma: PrismaClient; authenticateCustomer: RequestHandler }): Router {
  const { prisma, authenticateCustomer } = deps;
  const orderRouter = Router();
  const { createOrder, getOrders, getOrderById, cancelOrder, reorder, trackOrder } = createOrderController(prisma);

  // All customer order endpoints require authentication
  orderRouter.use(authenticateCustomer);

  orderRouter.post("/", validate(createOrderSchema), createOrder);
  orderRouter.get("/", validate(getOrdersQuerySchema), getOrders);
  orderRouter.get("/:orderId", validate(orderIdParamSchema), getOrderById);
  orderRouter.post("/:orderId/cancel", validate(cancelOrderSchema), cancelOrder);
  orderRouter.post("/:orderId/reorder", validate(orderIdParamSchema), reorder);
  orderRouter.get("/:orderId/track", validate(orderIdParamSchema), trackOrder);

  return orderRouter;
}
