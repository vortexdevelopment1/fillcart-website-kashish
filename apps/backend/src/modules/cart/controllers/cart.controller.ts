import type { Request, Response, NextFunction } from "express";
import { UnauthorizedError } from "../../../errors/app-error.js";
import { ERROR_CODES } from "../../../constants/error-codes.js";
import type { CartService } from "../services/cart.service.js";

function requireUserId(req: Request): string {
  const userId = req.customerAuth?.userId;
  if (!userId) {
    throw new UnauthorizedError("Customer authentication required", ERROR_CODES.UNAUTHORIZED);
  }
  return userId;
}

export class CartController {
  constructor(private readonly service: CartService) {}

  getCart = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.getCart(requireUserId(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  addItem = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.addItem(requireUserId(req), req.body ?? {});
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  updateItem = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.updateItemQuantity(
        requireUserId(req),
        String(req.params.itemId),
        req.body?.quantity
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  removeItem = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.removeItem(requireUserId(req), String(req.params.itemId));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  clearCart = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.clearCart(requireUserId(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  setDeliverySlot = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.setDeliverySlot(
        requireUserId(req),
        req.body?.deliveryMode,
        req.body?.deliverySlot
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  listCoupons = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.listCoupons();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  applyCoupon = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.applyCoupon(requireUserId(req), req.body?.couponCode);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  removeCoupon = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.removeCoupon(requireUserId(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };
}
