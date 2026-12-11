import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Prisma } from "../../../database/generated/client/client.js";
import { PaymentRepository } from "../repositories/payment.repository.js";
import { OrderRepository, type OrderWithDetails } from "../repositories/order.repository.js";
import { OrderService } from "./order.service.js";
import { DummyPaymentProvider } from "./paymentProvider/dummyProvider.js";
import type {
  PaymentDetailsPayload,
  PaymentProvider,
} from "./paymentProvider/paymentProvider.interface.js";
import type { InitiatePaymentInput, VerifyOtpInput } from "@fillcart/validations";
import { PAYMENT_CONFIG } from "../config/paymentConfig.js";
import { ORDER_CONFIG } from "../config/orderConfig.js";
import { ApiError } from "../utils/ApiError.js";
import { serialize } from "../utils/serialize.js";

export type InitiatePaymentPayload = InitiatePaymentInput["body"];
export type VerifyOtpPayload = VerifyOtpInput["body"];

export interface InitiatePaymentResponse {
  paymentId: string;
  status: string;
  amount: number;
  currency: string;
  maskedTarget: string;
  otpExpiresAt: Date | null;
  devHint?: string;
}

export interface VerifyOtpResponse {
  paymentId: string;
  status: "SUCCESS";
  orderId: string;
  orderNumber: string;
  amount: number;
}

export interface ResendOtpResponse {
  paymentId: string;
  otpExpiresAt: Date | null;
  resendsUsed: number;
  devHint?: string;
}

export interface CancelPaymentResponse {
  paymentId: string;
  status: string;
  message: string;
}

export class PaymentService {
  private readonly paymentRepo: PaymentRepository;
  private readonly orderRepo: OrderRepository;
  private readonly orderService: OrderService;
  private readonly _customProvider: PaymentProvider | null;

  constructor(prisma: PrismaClient, provider: PaymentProvider | null = null) {
    this.paymentRepo = new PaymentRepository(prisma);
    this.orderRepo = new OrderRepository(prisma);
    this.orderService = new OrderService(prisma);
    this._customProvider = provider;
  }

  getProvider(): PaymentProvider {
    if (this._customProvider) {
      return this._customProvider;
    }
    return new DummyPaymentProvider();
  }

  getPaymentMethods(): typeof PAYMENT_CONFIG.METHODS {
    return PAYMENT_CONFIG.METHODS;
  }

  async initiatePayment(
    userId: string,
    { orderId, method, details }: InitiatePaymentPayload
  ): Promise<InitiatePaymentResponse> {
    // 0. Ensure provider is available before processing (throws 503 if dummy disabled in production)
    const provider = this.getProvider();

    // 1. Fetch user order
    let order = await this.orderRepo.findUserOrderByIdOrNumber(orderId, userId);
    if (!order) {
      throw new ApiError(404, "Order not found", "NOT_FOUND");
    }

    // 2. Check lazy expiry
    order = await this.orderService.checkAndHandleLazyExpiry(order);
    if (order.status === ORDER_CONFIG.STATUSES.CANCELLED) {
      throw new ApiError(
        400,
        "Order payment session has expired (15 minutes). Please place a new order.",
        "ORDER_PAYMENT_EXPIRED"
      );
    }

    // 3. Ensure order is awaiting payment
    if (order.status !== ORDER_CONFIG.STATUSES.PAYMENT_PENDING) {
      throw new ApiError(
        400,
        `Order is not in payment pending state (current status: ${order.status})`,
        "ORDER_NOT_PAYABLE"
      );
    }

    // 4. Check failed attempts limit (max 3 failed payments allowed per order)
    const failedCount = await this.paymentRepo.countFailedPaymentsByOrderId(order.id);
    if (failedCount >= ORDER_CONFIG.MAX_PAYMENT_ATTEMPTS) {
      await this.orderService.failOnlinePaymentMaxAttempts(order);
      throw new ApiError(
        400,
        "Maximum payment attempts (3) exceeded for this order. The order has been cancelled and stock restored.",
        "MAX_PAYMENT_ATTEMPTS_EXCEEDED"
      );
    }

    // 5. Cancel any existing active OTP_PENDING payment for this order
    await this.paymentRepo.cancelActivePendingPayments(order.id);

    // 6. Invoke provider interface (SECURITY: details are sanitized, CVV is NEVER stored)
    const { cvv: _cvv, ...sanitizedDetails }: PaymentDetailsPayload & { cvv?: string } = details;

    const providerResult = await provider.initiatePayment({
      order,
      method,
      details: sanitizedDetails,
      userId,
    });

    // 7. Persist Payment record
    const payment = await this.paymentRepo.createPayment({
      orderId: order.id,
      userId,
      method,
      provider: "DUMMY",
      amount: order.total,
      currency: "INR",
      status: "OTP_PENDING",
      methodDetails: providerResult.methodDetails as Prisma.InputJsonValue,
      otpHash: providerResult.otpHash,
      otpExpiresAt: providerResult.otpExpiresAt,
      otpAttempts: 0,
      otpResends: 0,
      providerRef: providerResult.providerRef,
    });

    return {
      paymentId: payment.id,
      status: payment.status,
      amount: Number(payment.amount),
      currency: payment.currency,
      maskedTarget: providerResult.maskedTarget,
      otpExpiresAt: payment.otpExpiresAt,
      devHint: providerResult.devHint,
    };
  }

  async verifyOtp(
    userId: string,
    paymentId: string,
    { otp }: VerifyOtpPayload
  ): Promise<VerifyOtpResponse> {
    // 1. Fetch payment
    const payment = await this.paymentRepo.findPaymentByIdAndUser(paymentId, userId);
    if (!payment) {
      throw new ApiError(404, "Payment transaction not found", "NOT_FOUND");
    }

    if (payment.status !== "OTP_PENDING") {
      throw new ApiError(
        400,
        `Payment is not in OTP pending status (current status: ${payment.status})`,
        "PAYMENT_NOT_PENDING"
      );
    }

    // 2. Fetch order and check lazy expiry
    let order = await this.orderRepo.findUserOrderByIdOrNumber(payment.orderId, userId);
    if (!order) {
      throw new ApiError(404, "Associated order not found", "NOT_FOUND");
    }

    order = await this.orderService.checkAndHandleLazyExpiry(order);
    if (order.status === ORDER_CONFIG.STATUSES.CANCELLED) {
      await this.paymentRepo.updatePayment(payment.id, {
        status: "EXPIRED",
        failureReason: "PAYMENT_TIMEOUT",
      });
      throw new ApiError(
        400,
        "Order payment window has expired (15 minutes). Order has been cancelled.",
        "ORDER_PAYMENT_EXPIRED"
      );
    }

    // 3. Check OTP expiry
    if (payment.otpExpiresAt && new Date() > new Date(payment.otpExpiresAt)) {
      throw new ApiError(
        400,
        "OTP has expired. Please request a new OTP using resend-otp.",
        "OTP_EXPIRED"
      );
    }

    // 4. Delegate verification to provider interface
    const verifyResult = await this.getProvider().verifyOtp({ payment, otp });

    // Handle failure (wrong OTP or non-prod test decline hook)
    if (!verifyResult.success) {
      const isDeclineHook = verifyResult.reason === "PAYMENT_DECLINED";
      const newAttempts = isDeclineHook ? 3 : (payment.otpAttempts || 0) + 1;

      if (isDeclineHook || newAttempts >= PAYMENT_CONFIG.DUMMY_PROVIDER.MAX_OTP_ATTEMPTS) {
        const failureReason = isDeclineHook ? "PAYMENT_DECLINED" : "OTP_ATTEMPTS_EXCEEDED";

        await this.paymentRepo.updatePayment(payment.id, {
          status: "FAILED",
          failureReason,
          otpAttempts: newAttempts,
        });

        // Check total failed attempts on order
        const totalFailed = await this.paymentRepo.countFailedPaymentsByOrderId(order.id);
        if (totalFailed >= ORDER_CONFIG.MAX_PAYMENT_ATTEMPTS) {
          await this.orderService.failOnlinePaymentMaxAttempts(order);
        }

        throw new ApiError(
          400,
          isDeclineHook
            ? "Payment declined by issuing bank/provider (Test decline simulated)"
            : "Maximum OTP verification attempts (3) exceeded. Payment failed.",
          failureReason
        );
      }

      // Record incremented invalid attempt
      await this.paymentRepo.updatePayment(payment.id, {
        otpAttempts: newAttempts,
      });

      const remaining = PAYMENT_CONFIG.DUMMY_PROVIDER.MAX_OTP_ATTEMPTS - newAttempts;
      throw new ApiError(
        400,
        `Invalid OTP. You have ${remaining} attempt(s) remaining.`,
        "INVALID_OTP"
      );
    }

    // 5. Verification SUCCESS: Mark Payment SUCCESS and Order PLACED in transaction
    await this.paymentRepo.updatePayment(payment.id, {
      status: "SUCCESS",
      providerRef: verifyResult.providerRef || payment.providerRef,
    });

    const updatedOrder = await this.orderService.confirmOnlinePaymentSuccess(order.id, {
      method: payment.method,
      providerRef: verifyResult.providerRef || payment.providerRef,
    });

    return {
      paymentId: payment.id,
      status: "SUCCESS",
      orderId: updatedOrder.id,
      orderNumber: updatedOrder.orderNumber,
      amount: Number(payment.amount),
    };
  }

  async resendOtp(userId: string, paymentId: string): Promise<ResendOtpResponse> {
    const payment = await this.paymentRepo.findPaymentByIdAndUser(paymentId, userId);
    if (!payment) {
      throw new ApiError(404, "Payment transaction not found", "NOT_FOUND");
    }

    if (payment.status !== "OTP_PENDING") {
      throw new ApiError(
        400,
        `Cannot resend OTP for payment with status ${payment.status}`,
        "PAYMENT_NOT_PENDING"
      );
    }

    // Check order expiry
    const order = await this.orderRepo.findUserOrderByIdOrNumber(payment.orderId, userId);
    if (order) {
      const refreshed = await this.orderService.checkAndHandleLazyExpiry(order);
      if (refreshed.status === ORDER_CONFIG.STATUSES.CANCELLED) {
        throw new ApiError(400, "Order payment window has expired.", "ORDER_PAYMENT_EXPIRED");
      }
    }

    const currentResends = payment.otpResends || 0;
    if (currentResends >= PAYMENT_CONFIG.DUMMY_PROVIDER.MAX_OTP_RESENDS) {
      throw new ApiError(
        400,
        "Maximum OTP resends (3) exceeded for this payment transaction",
        "MAX_OTP_RESENDS_EXCEEDED"
      );
    }

    const resendResult = await this.getProvider().resendOtp({ payment });

    const updated = await this.paymentRepo.updatePayment(payment.id, {
      otpHash: resendResult.otpHash,
      otpExpiresAt: resendResult.otpExpiresAt,
      otpResends: currentResends + 1,
      otpAttempts: 0, // Reset attempt counter on fresh OTP
    });

    return {
      paymentId: updated.id,
      otpExpiresAt: updated.otpExpiresAt,
      resendsUsed: updated.otpResends,
      devHint: resendResult.devHint,
    };
  }

  async getPayment(userId: string, paymentId: string): Promise<Record<string, unknown>> {
    const payment = await this.paymentRepo.findPaymentByIdAndUser(paymentId, userId);
    if (!payment) {
      throw new ApiError(404, "Payment transaction not found", "NOT_FOUND");
    }

    // Refresh order status if lazy expired
    if (payment.order) {
      await this.orderService.checkAndHandleLazyExpiry(payment.order as unknown as OrderWithDetails);
    }

    const s = serialize(payment) as Record<string, unknown>;
    // Never expose internal hashes in responses
    delete s.otpHash;

    return s;
  }

  async cancelPayment(userId: string, paymentId: string): Promise<CancelPaymentResponse> {
    const payment = await this.paymentRepo.findPaymentByIdAndUser(paymentId, userId);
    if (!payment) {
      throw new ApiError(404, "Payment transaction not found", "NOT_FOUND");
    }

    if (payment.status !== "OTP_PENDING") {
      throw new ApiError(
        400,
        `Cannot cancel payment in status ${payment.status}`,
        "PAYMENT_NOT_CANCELLABLE"
      );
    }

    const updated = await this.paymentRepo.updatePayment(payment.id, {
      status: "CANCELLED",
      failureReason: "CANCELLED_BY_CUSTOMER",
    });

    return {
      paymentId: updated.id,
      status: updated.status,
      message: "Payment cancelled. Order remains pending for retry with another method.",
    };
  }
}
