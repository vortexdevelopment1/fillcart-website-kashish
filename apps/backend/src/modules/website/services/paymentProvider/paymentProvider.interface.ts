import type { WebsiteOrder, WebsitePayment } from "../../../../database/generated/client/client.js";

export type OnlinePaymentMethod = "UPI" | "CARD" | "NETBANKING" | "WALLET";

export interface PaymentDetailsPayload {
  upiId?: string;
  cardNumber?: string;
  expiry?: string;
  cardholderName?: string;
  bankCode?: string;
  walletCode?: string;
}

export interface InitiatePaymentParams {
  order: Pick<WebsiteOrder, "id" | "orderNumber" | "total" | "userId"> & { currency?: string };
  method: OnlinePaymentMethod | string;
  details: PaymentDetailsPayload;
  userId: string;
}

export interface InitiatePaymentResult {
  providerRef: string;
  status: string;
  maskedTarget: string;
  methodDetails: Record<string, unknown>;
  otpHash?: string;
  otpExpiresAt?: Date;
  metadata?: Record<string, unknown>;
  devHint?: string;
}

export interface VerifyOtpParams {
  payment: WebsitePayment;
  otp: string;
}

export interface VerifyOtpResult {
  success: boolean;
  reason?: string;
  providerRef?: string;
}

export interface ResendOtpParams {
  payment: WebsitePayment;
}

export interface ResendOtpResult {
  otpHash: string;
  otpExpiresAt: Date;
  devHint?: string;
}

/**
 * Payment Provider Interface Specification
 *
 * All payment providers (Dummy, Razorpay, Cashfree, Stripe) must adhere to this interface contract.
 * The application's PaymentService interacts strictly with this interface, ensuring that transitioning
 * from DUMMY to a live production gateway requires only swapping the provider instance.
 */
export interface PaymentProvider {
  initiatePayment(params: InitiatePaymentParams): Promise<InitiatePaymentResult>;
  verifyOtp(params: VerifyOtpParams): Promise<VerifyOtpResult>;
  resendOtp(params: ResendOtpParams): Promise<ResendOtpResult>;
}
