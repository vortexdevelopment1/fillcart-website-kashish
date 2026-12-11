import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router, type RequestHandler } from "express";
import { createPaymentController } from "../controllers/payment.controller.js";
import { validate } from "../middlewares/validate.js";
import { rateLimit } from "../middlewares/rateLimit.js";
import {
  initiatePaymentSchema,
  verifyOtpSchema,
  paymentIdParamSchema,
} from "@fillcart/validations";

export function createPaymentRouter(deps: { prisma: PrismaClient; authenticateCustomer: RequestHandler }): Router {
  const { prisma, authenticateCustomer } = deps;
  const paymentRouter = Router();
  const { getPaymentMethods, initiatePayment, verifyOtp, resendOtp, getPayment, cancelPayment } = createPaymentController(prisma);

  // Apply authenticateCustomer to all payment operations (strictly user-isolated)
  paymentRouter.use(authenticateCustomer);

  // 1. Available Payment Methods
  paymentRouter.get("/methods", getPaymentMethods);

  // 2. Initiate Payment Session (Rate limited)
  paymentRouter.post(
    "/initiate",
    rateLimit({
      windowMs: 10 * 60 * 1000,
      max: 15,
      message: "Too many payment initiation attempts. Please wait a few minutes before trying again.",
    }),
    validate(initiatePaymentSchema),
    initiatePayment
  );

  // 3. Verify OTP & Finalize Order (Rate limited to deter brute force)
  paymentRouter.post(
    "/:paymentId/verify-otp",
    rateLimit({
      windowMs: 5 * 60 * 1000,
      max: 10,
      message: "Too many OTP verification attempts. Please wait.",
    }),
    validate(verifyOtpSchema),
    verifyOtp
  );

  // 4. Resend OTP
  paymentRouter.post("/:paymentId/resend-otp", validate(paymentIdParamSchema), resendOtp);

  // 5. Query Payment Status & Summary
  paymentRouter.get("/:paymentId", validate(paymentIdParamSchema), getPayment);

  // 6. Cancel Pending Payment Session
  paymentRouter.post("/:paymentId/cancel", validate(paymentIdParamSchema), cancelPayment);

  return paymentRouter;
}
