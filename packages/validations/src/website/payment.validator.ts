import { z } from "zod";
import { isValidLuhn } from "./luhn.js";

export const initiatePaymentSchema = z.object({
  body: z
    .object({
      orderId: z
        .string({ error: (issue) => (issue.input === undefined ? "Order ID is required" : undefined) })
        .trim()
        .min(1, "Order ID cannot be empty"),
      method: z.enum(["UPI", "CARD", "NETBANKING", "WALLET"], { error: (issue) => (issue.input === undefined ? "Payment method is required (UPI, CARD, NETBANKING, WALLET)" : undefined) }),
      details: z.object({
        // UPI Fields
        upiId: z.string().trim().optional(),

        // Card Fields
        cardNumber: z.string().trim().optional(),
        expiry: z.string().trim().optional(),
        cardholderName: z.string().trim().optional(),
        cvv: z.string().trim().optional(),

        // Netbanking Fields
        bankCode: z.string().trim().optional(),

        // Wallet Fields
        walletCode: z.string().trim().optional(),
      }),
    })
    .superRefine((data, ctx) => {
      const { method, details } = data;

      if (method === "UPI") {
        if (!details.upiId) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "UPI ID is required for UPI payment",
            path: ["details", "upiId"],
          });
        } else if (!/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z0-9.\-_]{2,64}$/.test(details.upiId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Invalid UPI ID format (expected name@handle)",
            path: ["details", "upiId"],
          });
        }
      } else if (method === "CARD") {
        if (!details.cardNumber) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Card number is required",
            path: ["details", "cardNumber"],
          });
        } else if (!isValidLuhn(details.cardNumber)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Invalid card number (failed Luhn checksum)",
            path: ["details", "cardNumber"],
          });
        }

        if (!details.expiry || !/^(0[1-9]|1[0-2])\/?([0-9]{2})$/.test(details.expiry)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Invalid card expiry date (expected MM/YY)",
            path: ["details", "expiry"],
          });
        }

        if (!details.cvv || !/^\d{3,4}$/.test(details.cvv)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Invalid CVV (must be 3 or 4 digits)",
            path: ["details", "cvv"],
          });
        }
      } else if (method === "NETBANKING") {
        if (!details.bankCode || details.bankCode.length < 2) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Valid bank code is required for Net Banking",
            path: ["details", "bankCode"],
          });
        }
      } else if (method === "WALLET") {
        if (!details.walletCode || details.walletCode.length < 2) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Valid wallet code is required for Wallet payment",
            path: ["details", "walletCode"],
          });
        }
      }
    }),
});

export const verifyOtpSchema = z.object({
  params: z.object({
    paymentId: z.string().trim().min(1, "Payment ID is required"),
  }),
  body: z.object({
    otp: z
      .string({ error: (issue) => (issue.input === undefined ? "OTP is required" : undefined) })
      .trim()
      .regex(/^\d{6}$/, "OTP must be a 6-digit numeric string"),
  }),
});

export const paymentIdParamSchema = z.object({
  params: z.object({
    paymentId: z.string().trim().min(1, "Payment ID is required"),
  }),
});

export type InitiatePaymentInput = z.infer<typeof initiatePaymentSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type PaymentIdParamInput = z.infer<typeof paymentIdParamSchema>;
