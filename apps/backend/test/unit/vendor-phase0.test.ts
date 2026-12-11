import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response } from "express";
import { validateConfig as loadConfig } from "../../src/config/env.js";
import {
  CloudinaryStorageService,
  InMemoryStorageService,
  createStorageService,
} from "../../src/infrastructure/storage/index.js";
import { VendorOrderEventBus } from "../../src/infrastructure/messaging/vendor-events.js";
import { CryptoService } from "../../src/modules/auth/services/crypto.service.js";
import {
  createAuthenticateVendor,
  requireVendorStore,
} from "../../src/middleware/authenticate-vendor.js";
import {
  otpLoginRequestSchema,
  panKycRequestSchema,
  bankDetailsRequestSchema,
  createOrUpdateProductSchema,
  createWithdrawalRequestSchema,
  createOrUpdatePromotionSchema,
} from "@fillcart/validations";

describe("Phase 0 — Vendor Foundation (Storage, SSE Bus, Validations, Auth Middleware)", () => {
  it("storage factory returns InMemoryStorageService in test and Cloudinary computes deterministic SHA-1 signatures", async () => {
    const config = loadConfig({ NODE_ENV: "test" });
    const storage = createStorageService(config);
    expect(storage).toBeInstanceOf(InMemoryStorageService);

    const uploaded = await storage.uploadFile({
      buffer: Buffer.from("hello-shop"),
      fileName: "shop front.jpg",
      mimeType: "image/jpeg",
      folder: "store-photos",
      ownerId: "vendor-1",
    });

    expect(uploaded.provider).toBe("memory");
    expect(uploaded.url).toContain("store-photos/vendor-1");
    await storage.deleteFile(uploaded.key);
    expect((storage as InMemoryStorageService).hasFile(uploaded.key)).toBe(false);

    const cloudinary = new CloudinaryStorageService({
      cloudName: "demo",
      apiKey: "key123",
      apiSecret: "secret456",
      baseFolder: "fillcart/vendors",
    });
    const sig1 = cloudinary.computeSignature({ timestamp: "1700000000", folder: "a/b" });
    const sig2 = cloudinary.computeSignature({ folder: "a/b", timestamp: "1700000000" });
    expect(sig1).toBe(sig2);
    expect(sig1).toHaveLength(40);
  });

  it("VendorOrderEventBus delivers SSE payloads only to subscribed stores and unsubscribes cleanly", () => {
    const bus = new VendorOrderEventBus();
    const writesA: string[] = [];
    const writesB: string[] = [];

    const mockResA = { writableEnded: false, write: (chunk: string) => writesA.push(chunk) } as unknown as Response;
    const mockResB = { writableEnded: false, write: (chunk: string) => writesB.push(chunk) } as unknown as Response;

    const unsubA = bus.subscribe("store-a", mockResA);
    bus.subscribe("store-b", mockResB);

    const count = bus.publish({
      id: "evt-1",
      type: "order.created",
      storeId: "store-a",
      timestamp: new Date().toISOString(),
      data: { orderCode: "FC2839" },
    });

    expect(count).toBe(1);
    expect(writesA).toHaveLength(1);
    expect(writesA[0]).toContain("event: order.created");
    expect(writesB).toHaveLength(0);

    unsubA();
    expect(bus.getSubscriberCount("store-a")).toBe(0);
  });

  it("shared vendor Zod schemas enforce PAN, IFSC, matching bank accounts, pricing, and withdrawal bounds", () => {
    expect(
      otpLoginRequestSchema.safeParse({
        challengeId: "ch-1",
        otp: "1234",
        phone: "+919876543210",
        accountType: "VENDOR_APPLICANT",
      }).success
    ).toBe(true);

    expect(panKycRequestSchema.safeParse({ panNumber: "abcde1234f" }).success).toBe(true);
    expect(panKycRequestSchema.safeParse({ panNumber: "INVALID" }).success).toBe(false);

    expect(
      bankDetailsRequestSchema.safeParse({
        bankName: "HDFC Bank",
        accountHolderName: "Ramesh Kumar",
        accountNumber: "123456789012",
        confirmAccountNumber: "123456789099",
        ifscCode: "HDFC0001234",
      }).success
    ).toBe(false);

    expect(
      createOrUpdateProductSchema.safeParse({
        name: "Fresh Tomato",
        category: "Vegetables",
        subCategory: "Daily",
        unitPackSize: "1 kg",
        mrp: 40,
        sellingPrice: 50, // > MRP
        gstRate: 5,
        stockQuantity: 20,
      }).success
    ).toBe(false);

    expect(
      createWithdrawalRequestSchema.safeParse({
        amount: 499,
        bankAccountId: "550e8400-e29b-41d4-a716-446655440000",
      }).success
    ).toBe(false);

    expect(
      createOrUpdatePromotionSchema.safeParse({
        promotionType: "PERCENTAGE_FLAT",
        offerName: "Weekend Sale",
        discountType: "PERCENTAGE",
        discountValue: 120,
        applicableOn: "ALL_PRODUCTS",
        startDate: "2026-12-01T00:00:00.000Z",
        endDate: "2026-12-05T00:00:00.000Z",
      }).success
    ).toBe(false);
  });

  describe("authenticateVendor & requireVendorStore middleware", () => {
    let cryptoService: CryptoService;
    let mockPrisma: any;

    beforeEach(() => {
      const config = loadConfig({ NODE_ENV: "test" });
      cryptoService = new CryptoService(config);
      mockPrisma = {
        sessionFamily: {
          findUnique: vi.fn(),
        },
      };
    });

    it("attaches req.vendorAuth for valid VENDOR_APPLICANT token and active session", async () => {
      const nowSec = Math.floor(Date.now() / 1000);
      const token = cryptoService.signJwt({
        sub: "user-1",
        iss: "https://auth.fillcart.internal",
        aud: "vendor-backend",
        iat: nowSec,
        nbf: nowSec,
        exp: nowSec + 900,
        jti: "jti-1",
        token_use: "access",
        session_id: "sess-1",
        account_type: "VENDOR_APPLICANT",
        account_status: "ACTIVE",
      });

      mockPrisma.sessionFamily.findUnique.mockResolvedValueOnce({
        isRevoked: false,
        expiresAt: new Date(Date.now() + 3600_000),
        userId: "user-1",
        user: {
          status: "ACTIVE",
          accountType: "VENDOR_APPLICANT",
          vendorProfile: {
            id: "vendor-1",
            onboardingStatus: "APPROVED",
            store: { id: "store-1" },
          },
        },
      });

      const mw = createAuthenticateVendor(mockPrisma, cryptoService);
      const req = { headers: { authorization: `Bearer ${token}` }, query: {} } as unknown as Request;
      const next = vi.fn();

      await mw(req, {} as Response, next);
      expect(next).toHaveBeenCalledWith();
      expect(req.vendorAuth).toEqual({
        userId: "user-1",
        sessionId: "sess-1",
        accountType: "VENDOR_APPLICANT",
        userStatus: "ACTIVE",
        audience: "vendor-backend",
        vendorId: "vendor-1",
        storeId: "store-1",
        onboardingStatus: "APPROVED",
      });

      const storeNext = vi.fn();
      requireVendorStore(req, {} as Response, storeNext);
      expect(storeNext).toHaveBeenCalledWith();
    });

    it("rejects non-vendor CUSTOMER tokens with ForbiddenError", async () => {
      const nowSec = Math.floor(Date.now() / 1000);
      const token = cryptoService.signJwt({
        sub: "cust-1",
        iss: "https://auth.fillcart.internal",
        aud: "vendor-backend",
        iat: nowSec,
        nbf: nowSec,
        exp: nowSec + 900,
        jti: "jti-2",
        token_use: "access",
        session_id: "sess-2",
        account_type: "CUSTOMER",
        account_status: "ACTIVE",
      });

      const mw = createAuthenticateVendor(mockPrisma, cryptoService);
      const req = { headers: { authorization: `Bearer ${token}` }, query: {} } as unknown as Request;
      const next = vi.fn();

      await mw(req, {} as Response, next);
      const err = next.mock.calls[0]?.[0] as Error & { statusCode?: number };
      expect(err.statusCode).toBe(403);
    });

    it("blocks requireVendorStore when storeId is missing", () => {
      const req = {
        vendorAuth: {
          userId: "user-1",
          sessionId: "sess-1",
          accountType: "VENDOR_APPLICANT",
          userStatus: "PENDING_APPROVAL",
          audience: "vendor-onboarding",
          vendorId: "vendor-1",
          storeId: null,
          onboardingStatus: "IN_PROGRESS",
        },
      } as unknown as Request;

      const next = vi.fn();
      requireVendorStore(req, {} as Response, next);
      const err = next.mock.calls[0]?.[0] as Error & { statusCode?: number };
      expect(err.statusCode).toBe(403);
    });
  });
});
