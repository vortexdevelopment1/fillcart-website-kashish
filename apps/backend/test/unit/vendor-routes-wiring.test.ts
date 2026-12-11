import { describe, it, expect, beforeAll, vi } from "vitest";
import express, { type Express } from "express";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { validateConfig } from "../../src/config/env.js";
import { errorHandler } from "../../src/middleware/error-handler.js";
import { CryptoService } from "../../src/modules/auth/services/crypto.service.js";
import { createAuthenticateVendor } from "../../src/middleware/authenticate-vendor.js";
import { InMemoryStorageService } from "../../src/infrastructure/storage/index.js";
import { VendorOrderEventBus } from "../../src/infrastructure/messaging/vendor-events.js";
import { createVendorModuleRouter } from "../../src/modules/vendors/routes/index.js";

describe("Vendor API Route Wiring, Auth & Validation Integration Tests", () => {
  let app: Express;
  let authedTestApp: Express;
  let vendorWithoutStoreToken: string;
  let vendorWithStoreToken: string;
  let customerToken: string;

  beforeAll(() => {
    const config = validateConfig({
      NODE_ENV: "test",
      LOG_LEVEL: "silent",
      STORAGE_PROVIDER: "memory",
      JWT_ISSUER_URL: "https://auth.fillcart.internal",
      JWT_ACTIVE_KID: "k-test-vendor-wiring-1",
    });

    app = createApp(config);

    const cryptoService = new CryptoService(config);

    const mockPrisma: any = {
      sessionFamily: {
        findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
          if (where.id === "sess-with-store") {
            return {
              isRevoked: false,
              expiresAt: new Date(Date.now() + 3600_000),
              userId: "user-with-store",
              user: {
                status: "ACTIVE",
                accountType: "VENDOR_APPLICANT",
                vendorProfile: {
                  id: "vendor-1",
                  onboardingStatus: "APPROVED",
                  store: { id: "store-1" },
                },
              },
            };
          }
          return {
            isRevoked: false,
            expiresAt: new Date(Date.now() + 3600_000),
            userId: "user-no-store",
            user: {
              status: "ACTIVE",
              accountType: "VENDOR_APPLICANT",
              vendorProfile: {
                id: "vendor-2",
                onboardingStatus: "IN_PROGRESS",
                store: null,
              },
            },
          };
        }),
      },
    };

    const nowSec = Math.floor(Date.now() / 1000);

    vendorWithStoreToken = cryptoService.signJwt({
      sub: "user-with-store",
      iss: config.JWT_ISSUER_URL,
      aud: "vendor-backend",
      iat: nowSec,
      nbf: nowSec,
      exp: nowSec + 900,
      jti: "jti-1",
      token_use: "access",
      session_id: "sess-with-store",
      account_type: "VENDOR_APPLICANT",
      account_status: "ACTIVE",
    });

    vendorWithoutStoreToken = cryptoService.signJwt({
      sub: "user-no-store",
      iss: config.JWT_ISSUER_URL,
      aud: "vendor-onboarding",
      iat: nowSec,
      nbf: nowSec,
      exp: nowSec + 900,
      jti: "jti-2",
      token_use: "access",
      session_id: "sess-no-store",
      account_type: "VENDOR_APPLICANT",
      account_status: "ACTIVE",
    });

    customerToken = cryptoService.signJwt({
      sub: "user-customer",
      iss: config.JWT_ISSUER_URL,
      aud: "vendor-backend",
      iat: nowSec,
      nbf: nowSec,
      exp: nowSec + 900,
      jti: "jti-3",
      token_use: "access",
      session_id: "sess-cust",
      account_type: "CUSTOMER",
      account_status: "ACTIVE",
    });

    const authenticateVendor = createAuthenticateVendor(mockPrisma, cryptoService, {
      allowQueryToken: false,
    });
    const authenticateVendorStream = createAuthenticateVendor(mockPrisma, cryptoService, {
      allowQueryToken: true,
    });

    authedTestApp = express();
    authedTestApp.use(express.json());
    authedTestApp.use(
      "/api/v1/vendor",
      createVendorModuleRouter({
        prisma: mockPrisma,
        storage: new InMemoryStorageService(),
        otpService: {} as any,
        eventBus: new VendorOrderEventBus(),
        kycSecret: "test-kyc-secret-minimum-32-characters!!",
        authenticateVendor,
        authenticateVendorStream,
      })
    );
    authedTestApp.use(errorHandler);
  });

  it("validates OTP schema boundary on POST /api/v1/auth/otp/login", async () => {
    const res = await request(app).post("/api/v1/auth/otp/login").send({
      challengeId: "ch-1",
      otp: "12", // neither 4-digit nor 6-digit OTP
      phone: "+919876543210",
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("enforces 401 authentication across all Vendor App endpoints mounted on createApp", async () => {
    const endpoints: Array<[string, string]> = [
      ["get", "/api/v1/vendor/categories"],
      ["post", "/api/v1/vendor/uploads"],
      ["get", "/api/v1/vendor/onboarding/status"],
      ["get", "/api/v1/vendor/dashboard"],
      ["patch", "/api/v1/vendor/store/status"],
      ["get", "/api/v1/vendor/orders/pending-alerts"],
      ["get", "/api/v1/vendor/orders/stream"],
      ["get", "/api/v1/vendor/orders"],
      ["get", "/api/v1/vendor/inventory/metrics"],
      ["get", "/api/v1/vendor/products"],
      ["get", "/api/v1/vendor/earnings/summary"],
      ["get", "/api/v1/vendor/settlements"],
      ["post", "/api/v1/vendor/withdrawals"],
      ["get", "/api/v1/vendor/analytics/sales/overview"],
      ["get", "/api/v1/vendor/analytics/revenue"],
      ["get", "/api/v1/vendor/promotions/summary"],
      ["get", "/api/v1/vendor/promotions"],
      ["get", "/api/v1/vendor/profile"],
      ["get", "/api/v1/vendor/store/business-details"],
      ["get", "/api/v1/vendor/bank-accounts"],
      ["get", "/api/v1/vendor/notifications"],
      ["get", "/api/v1/vendor/support/faqs"],
    ];

    for (const [method, path] of endpoints) {
      const res = await (request(app) as any)[method](path);
      expect(res.status, `Expected 401 on ${method.toUpperCase()} ${path}`).toBe(401);
    }
  });

  it("enforces role guards (403 for CUSTOMER) and requireVendorStore guards (403 when store missing)", async () => {
    const customerRes = await request(authedTestApp)
      .get("/api/v1/vendor/profile")
      .set("Authorization", `Bearer ${customerToken}`);
    expect(customerRes.status).toBe(403);

    const noStoreDashboardRes = await request(authedTestApp)
      .get("/api/v1/vendor/dashboard")
      .set("Authorization", `Bearer ${vendorWithoutStoreToken}`);
    expect(noStoreDashboardRes.status).toBe(403);

    const noStorePromotionsRes = await request(authedTestApp)
      .get("/api/v1/vendor/promotions")
      .set("Authorization", `Bearer ${vendorWithoutStoreToken}`);
    expect(noStorePromotionsRes.status).toBe(403);

    const faqsRes = await request(authedTestApp)
      .get("/api/v1/vendor/support/faqs")
      .set("Authorization", `Bearer ${vendorWithoutStoreToken}`);
    expect(faqsRes.status).toBe(200);
    expect(Array.isArray(faqsRes.body.faqs)).toBe(true);
  });

  it("enforces Zod request validation (400 VALIDATION_ERROR) across Phase 1-8 routes", async () => {
    const checks: Array<{ method: "post" | "put" | "patch"; path: string; body: any }> = [
      {
        method: "post",
        path: "/api/v1/vendor/kyc/pan",
        body: { panNumber: "INVALID" },
      },
      {
        method: "post",
        path: "/api/v1/vendor/orders/not-a-uuid/accept",
        body: {},
      },
      {
        method: "post",
        path: "/api/v1/vendor/products",
        body: { name: "A" },
      },
      {
        method: "post",
        path: "/api/v1/vendor/withdrawals",
        body: { amount: 10 },
      },
      {
        method: "post",
        path: "/api/v1/vendor/promotions",
        body: { offerName: "Bad", discountType: "PERCENTAGE", discountValue: 150 },
      },
      {
        method: "put",
        path: "/api/v1/vendor/bank-accounts",
        body: {
          bankName: "HDFC",
          accountHolderName: "Ramesh",
          accountNumber: "123456789",
          confirmAccountNumber: "987654321",
          ifscCode: "HDFC0001234",
        },
      },
      {
        method: "patch",
        path: "/api/v1/vendor/profile",
        body: { ownerName: "A" },
      },
    ];

    for (const c of checks) {
      const res = await request(authedTestApp)
        [c.method](c.path)
        .set("Authorization", `Bearer ${vendorWithStoreToken}`)
        .send(c.body);

      expect(res.status, `Expected 400 on ${c.method.toUpperCase()} ${c.path}`).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    }
  });
});
