import crypto from "node:crypto";
import type {
  InitiatePaymentParams,
  InitiatePaymentResult,
  PaymentProvider,
  ResendOtpParams,
  ResendOtpResult,
  VerifyOtpParams,
  VerifyOtpResult,
} from "./paymentProvider.interface.js";
import { PAYMENT_CONFIG } from "../../config/paymentConfig.js";
import { detectCardBrand } from "../../utils/luhn.js";
import { ApiError } from "../../utils/ApiError.js";

type DummyProviderConfig = typeof PAYMENT_CONFIG.DUMMY_PROVIDER;

interface OtpDetails {
  rawOtp: string;
  otpHash: string;
  otpExpiresAt: Date;
  devHint: string | undefined;
}

/**
 * Hash utility for secure OTP storage
 * SECURITY: OTP is NEVER stored in plain text.
 */
function hashOtp(otp: string): string {
  return crypto.createHash("sha256").update(String(otp)).digest("hex");
}

export class DummyPaymentProvider implements PaymentProvider {
  private readonly config: DummyProviderConfig;

  constructor(config: DummyProviderConfig = PAYMENT_CONFIG.DUMMY_PROVIDER) {
    this.config = config;
    this.checkProductionGuard();
  }

  /**
   * Production Guard
   * Prevents dummy provider and static OTP "123456" from functioning in production
   * unless explicitly enabled via ALLOW_DUMMY_PAYMENTS="true".
   */
  checkProductionGuard(): void {
    const isProd = process.env.NODE_ENV === "production";
    const isAllowed = process.env.ALLOW_DUMMY_PAYMENTS === "true";

    if (isProd && !isAllowed) {
      throw new ApiError(
        503,
        "Dummy payment provider is disabled in production",
        "PAYMENT_PROVIDER_UNAVAILABLE"
      );
    }
  }

  get isNonProd(): boolean {
    return process.env.NODE_ENV !== "production";
  }

  /**
   * Generates a random or standard dummy OTP and returns its SHA-256 hash
   */
  generateOtpDetails(): OtpDetails {
    this.checkProductionGuard();
    const rawOtp = this.config.OTP || "123456";
    const otpHash = hashOtp(rawOtp);
    const otpExpiresAt = new Date(Date.now() + this.config.OTP_VALIDITY_MINUTES * 60 * 1000);

    return {
      rawOtp,
      otpHash,
      otpExpiresAt,
      devHint: this.isNonProd ? `Demo OTP: ${rawOtp}` : undefined,
    };
  }

  async initiatePayment({ order, method, details }: InitiatePaymentParams): Promise<InitiatePaymentResult> {
    this.checkProductionGuard();
    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    const providerRef = `DUMMY-${randomSuffix}`;

    let maskedTarget = "";
    const methodDetails: Record<string, unknown> = { method };
    let shouldDeclineOnVerify = false;

    if (method === "UPI") {
      const upiId = (details.upiId ?? "").trim();
      const [handle = "", domain = ""] = upiId.split("@");
      const maskedHandle = handle.length <= 2 ? `${handle}*` : `${handle.slice(0, 2)}***${handle.slice(-1)}`;
      maskedTarget = `${maskedHandle}@${domain}`;
      methodDetails.upiId = maskedTarget;

      // Non-prod test decline hook: UPI ending in @fail
      if (upiId.toLowerCase().endsWith(this.config.TEST_DECLINE_UPI_SUFFIX)) {
        shouldDeclineOnVerify = true;
      }
    } else if (method === "CARD") {
      const cleanedCard = String(details.cardNumber).replace(/\D/g, "");
      const brand = detectCardBrand(cleanedCard);
      const last4 = cleanedCard.slice(-4);
      maskedTarget = `${brand} card ending in ${last4}`;
      methodDetails.brand = brand;
      methodDetails.last4 = last4;
      methodDetails.expiry = details.expiry;
      if (details.cardholderName) {
        methodDetails.cardholderName = details.cardholderName.trim();
      }

      // Non-prod test decline hook: Card number 4000000000000002
      if (cleanedCard === this.config.TEST_DECLINE_CARD_NUMBER) {
        shouldDeclineOnVerify = true;
      }
    } else if (method === "NETBANKING") {
      const netbankingMethod = PAYMENT_CONFIG.METHODS.find((m) => m.id === "NETBANKING");
      const bankOptions = (netbankingMethod?.options ?? []) as Array<{ code: string; name: string }>;
      const bank = bankOptions.find((b) => b.code === details.bankCode);
      const bankName = bank?.name || details.bankCode || "";
      maskedTarget = `Net Banking (${bankName})`;
      methodDetails.bankCode = details.bankCode;
      methodDetails.bankName = bankName;
    } else if (method === "WALLET") {
      const walletMethod = PAYMENT_CONFIG.METHODS.find((m) => m.id === "WALLET");
      const walletOptions = (walletMethod?.options ?? []) as Array<{ code: string; name: string }>;
      const wallet = walletOptions.find((w) => w.code === details.walletCode);
      const walletName = wallet?.name || details.walletCode || "";
      maskedTarget = `Digital Wallet (${walletName})`;
      methodDetails.walletCode = details.walletCode;
      methodDetails.walletName = walletName;
    }

    const { otpHash, otpExpiresAt, devHint } = this.generateOtpDetails();

    return {
      providerRef,
      status: "OTP_PENDING",
      maskedTarget,
      methodDetails,
      otpHash,
      otpExpiresAt,
      metadata: {
        shouldDeclineOnVerify,
        amount: Number(order.total),
      },
      devHint,
    };
  }

  async verifyOtp({ payment, otp }: VerifyOtpParams): Promise<VerifyOtpResult> {
    this.checkProductionGuard();

    if (!payment.otpHash) {
      return { success: false, reason: "OTP_NOT_FOUND" };
    }

    const submittedHash = hashOtp(otp);
    if (submittedHash !== payment.otpHash) {
      return { success: false, reason: "INVALID_OTP" };
    }

    // Check test decline hook
    const storedDetails =
      payment.methodDetails && typeof payment.methodDetails === "object" && !Array.isArray(payment.methodDetails)
        ? (payment.methodDetails as Record<string, unknown>)
        : {};
    const metadata =
      storedDetails.metadata && typeof storedDetails.metadata === "object" && !Array.isArray(storedDetails.metadata)
        ? (storedDetails.metadata as Record<string, unknown>)
        : {};
    const isTestDeclineCard = storedDetails.last4 === "0002" && storedDetails.brand === "Visa";
    const isTestDeclineUpi = String(storedDetails.upiId || "").endsWith(this.config.TEST_DECLINE_UPI_SUFFIX);

    if (Boolean(metadata.shouldDeclineOnVerify) || isTestDeclineCard || isTestDeclineUpi) {
      return { success: false, reason: "PAYMENT_DECLINED" };
    }

    return {
      success: true,
      providerRef: payment.providerRef || `DUMMY-TXN-${Date.now()}`,
    };
  }

  async resendOtp({ payment: _payment }: ResendOtpParams): Promise<ResendOtpResult> {
    this.checkProductionGuard();
    const { otpHash, otpExpiresAt, devHint } = this.generateOtpDetails();
    return {
      otpHash,
      otpExpiresAt,
      devHint,
    };
  }
}
