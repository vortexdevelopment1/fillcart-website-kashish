import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { NextFunction, Request, Response } from "express";
import { OrderService, type CreateOrderPayload, type GetOrdersParams } from "../services/order.service.js";
import type { CancelOrderInput } from "@fillcart/validations";

export function createOrderController(prisma: PrismaClient) {
  const orderService = new OrderService(prisma);

  async function createOrder(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const order = await orderService.createOrder(req.customerAuth!.userId, req.body as CreateOrderPayload);
      return res.status(201).json({
        success: true,
        data: order,
      });
    } catch (err) {
      next(err);
    }
  }

  async function getOrders(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const result = await orderService.getOrders(req.customerAuth!.userId, req.query as GetOrdersParams);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async function getOrderById(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const order = await orderService.getOrderById(req.customerAuth!.userId, String(req.params.orderId));
      return res.status(200).json({
        success: true,
        data: order,
      });
    } catch (err) {
      next(err);
    }
  }

  async function cancelOrder(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const body = req.body as CancelOrderInput["body"] | undefined;
      const order = await orderService.cancelOrder(
        req.customerAuth!.userId,
        String(req.params.orderId),
        body?.reason
      );
      return res.status(200).json({
        success: true,
        data: order,
      });
    } catch (err) {
      next(err);
    }
  }

  async function reorder(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const result = await orderService.reorder(req.customerAuth!.userId, String(req.params.orderId));
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async function trackOrder(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const tracking = await orderService.trackOrder(req.customerAuth!.userId, String(req.params.orderId));
      return res.status(200).json({
        success: true,
        data: tracking,
      });
    } catch (err) {
      next(err);
    }
  }

  return {
    createOrder,
    getOrders,
    getOrderById,
    cancelOrder,
    reorder,
    trackOrder,
  };
}
