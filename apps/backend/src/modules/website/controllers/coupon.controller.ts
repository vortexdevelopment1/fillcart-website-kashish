import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { NextFunction, Request, Response } from "express";
import { CouponService } from "../services/coupon.service.js";
import type { ApplyCouponInput } from "@fillcart/validations";

export function createCouponController(prisma: PrismaClient) {
  const couponService = new CouponService(prisma);

  async function applyCoupon(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const { code } = req.body as ApplyCouponInput["body"];
      const cart = await couponService.applyCoupon(req.customerAuth!.userId, code);
      return res.status(200).json({
        success: true,
        data: cart,
      });
    } catch (err) {
      next(err);
    }
  }

  async function removeCoupon(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const cart = await couponService.removeCoupon(req.customerAuth!.userId);
      return res.status(200).json({
        success: true,
        data: cart,
      });
    } catch (err) {
      next(err);
    }
  }

  return {
    applyCoupon,
    removeCoupon,
  };
}
