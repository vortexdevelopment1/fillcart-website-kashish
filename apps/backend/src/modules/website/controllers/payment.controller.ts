import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { PaymentService } from "../services/payment.service.js";
import type {
  InitiatePaymentInput,
  PaymentIdParamInput,
  VerifyOtpInput,
} from "@fillcart/validations";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createPaymentController(prisma: PrismaClient) {
  const paymentService = new PaymentService(prisma);

  const getPaymentMethods = asyncHandler(async (_req: Request, res: Response) => {
    const methods = paymentService.getPaymentMethods();

    res.json({
      success: true,
      data: methods,
    });
  });

  const initiatePayment = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.customerAuth!.userId;
    const { body } = req.validated as InitiatePaymentInput;
    const { orderId, method, details } = body;

    const result = await paymentService.initiatePayment(userId, {
      orderId,
      method,
      details,
    });

    res.status(201).json({
      success: true,
      message: "Payment initiated. Please verify with OTP to complete the transaction.",
      data: result,
    });
  });

  const verifyOtp = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.customerAuth!.userId;
    const { params, body } = req.validated as VerifyOtpInput;

    const result = await paymentService.verifyOtp(userId, params.paymentId, { otp: body.otp });

    res.json({
      success: true,
      message: "Payment verified successfully. Order confirmed!",
      data: result,
    });
  });

  const resendOtp = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.customerAuth!.userId;
    const { params } = req.validated as PaymentIdParamInput;

    const result = await paymentService.resendOtp(userId, params.paymentId);

    res.json({
      success: true,
      message: "A new OTP has been sent.",
      data: result,
    });
  });

  const getPayment = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.customerAuth!.userId;
    const { params } = req.validated as PaymentIdParamInput;

    const payment = await paymentService.getPayment(userId, params.paymentId);

    res.json({
      success: true,
      data: payment,
    });
  });

  const cancelPayment = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.customerAuth!.userId;
    const { params } = req.validated as PaymentIdParamInput;

    const result = await paymentService.cancelPayment(userId, params.paymentId);

    res.json({
      success: true,
      data: result,
    });
  });

  return {
    getPaymentMethods,
    initiatePayment,
    verifyOtp,
    resendOtp,
    getPayment,
    cancelPayment,
  };
}
