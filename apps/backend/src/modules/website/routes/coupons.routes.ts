import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router, type RequestHandler } from "express";
import { createCouponController } from "../controllers/coupon.controller.js";
import { validate } from "../middlewares/validate.js";
import { applyCouponSchema } from "@fillcart/validations";

export function createCouponRouter(deps: { prisma: PrismaClient; authenticateCustomer: RequestHandler }): Router {
  const { prisma, authenticateCustomer } = deps;
  const couponRouter = Router();
  const { applyCoupon, removeCoupon } = createCouponController(prisma);

  // All coupon endpoints require customer authentication
  couponRouter.use(authenticateCustomer);

  couponRouter.post("/apply", validate(applyCouponSchema), applyCoupon);
  couponRouter.delete("/remove", removeCoupon);

  return couponRouter;
}
