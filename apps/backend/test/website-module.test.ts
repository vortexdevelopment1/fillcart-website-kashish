import { describe, it, expect, beforeEach, vi } from "vitest";
import express, { type Express } from "express";
import request from "supertest";
import crypto from "node:crypto";
import { validateConfig } from "../src/config/env.js";
import {
  requestIdMiddleware,
  errorHandler,
  notFoundHandler,
  createAuthenticateCustomer,
  createOptionalAuthenticateCustomer,
  createAuthenticateRider,
  createAuthenticateAdmin,
} from "../src/middleware/index.js";
import { CryptoService } from "../src/modules/auth/services/crypto.service.js";
import { createWebsiteModuleRouter } from "../src/modules/website/routes/index.js";
import type { PrismaClient } from "../src/database/generated/client/client.js";

describe("Consolidated Website Module (/api/v1/website) & Role Auth Middlewares", () => {
  let app: Express;
  let cryptoService: CryptoService;
  let mockPrisma: Record<string, any>;

  const customerId = "11111111-1111-4111-8111-111111111111";
  const riderId = "22222222-2222-4222-8222-222222222222";
  const adminId = "33333333-3333-4333-8333-333333333333";
  const activeSessionId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const revokedSessionId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

  function mintToken(overrides: Record<string, unknown> = {}): string {
    const nowSec = Math.floor(Date.now() / 1000);
    return cryptoService.signJwt({
      sub: customerId,
      iss: "https://auth.fillcart.internal",
      aud: "customer-backend",
      iat: nowSec,
      nbf: nowSec,
      exp: nowSec + 900,
      jti: crypto.randomUUID(),
      token_use: "access",
      session_id: activeSessionId,
      account_type: "CUSTOMER",
      account_status: "ACTIVE",
      ...overrides,
    });
  }

  beforeEach(() => {
    const config = validateConfig({
      NODE_ENV: "test",
      LOG_LEVEL: "silent",
      JWT_ISSUER_URL: "https://auth.fillcart.internal",
      JWT_ACTIVE_KID: "test-website-kid-1",
    });
    cryptoService = new CryptoService(config);

    mockPrisma = {
      sessionFamily: {
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
          if (where.id === revokedSessionId) {
            return {
              id: revokedSessionId,
              userId: customerId,
              isRevoked: true,
              expiresAt: new Date(Date.now() + 60_000),
              user: { status: "ACTIVE", accountType: "CUSTOMER", customerProfile: { id: "cp-1" } },
            };
          }
          if (where.id === activeSessionId) {
            return {
              id: activeSessionId,
              userId: customerId,
              isRevoked: false,
              expiresAt: new Date(Date.now() + 60_000),
              user: {
                status: "ACTIVE",
                accountType: "CUSTOMER",
                customerProfile: { id: "cp-1" },
                role: { name: "ADMIN" },
                adminProfileAssignments: [{ profileId: "prof-ops" }],
              },
            };
          }
          return null;
        }),
      },
      websiteCategory: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      websiteStore: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "s-far",
            slug: "far-store",
            name: "Far Store",
            category: "Grocery",
            rating: 4.5,
            reviewCount: 10,
            latitude: 22.8,
            longitude: 75.95,
            deliveryTimeMin: 25,
            deliveryTimeMax: 35,
            minOrderAmount: 99,
            freeDeliveryThreshold: 299,
            isVerified: true,
            isActive: true,
          },
          {
            id: "s-near",
            slug: "near-store",
            name: "Near Store",
            category: "Grocery",
            rating: 4.8,
            reviewCount: 50,
            latitude: 22.7595,
            longitude: 75.8975,
            deliveryTimeMin: 12,
            deliveryTimeMax: 18,
            minOrderAmount: 0,
            freeDeliveryThreshold: 199,
            isVerified: true,
            isActive: true,
          },
        ]),
      },
      websiteProduct: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        findFirst: vi.fn().mockResolvedValue({
          id: "prod-oos",
          slug: "oat-milk",
          name: "Oat Milk",
          inStock: false,
          countInStock: 0,
          isActive: true,
        }),
      },
      websiteCart: {
        findUnique: vi.fn().mockResolvedValue({
          id: "cart-1",
          userId: customerId,
          appliedCouponCode: null,
          items: [],
        }),
      },
      websiteStockNotification: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({
          id: "sn-1",
          productId: "prod-oos",
          email: "guest@fillcart.in",
          status: "PENDING",
        }),
      },
      websitePrescription: {
        count: vi.fn().mockResolvedValue(0),
      },
    };

    const prisma = mockPrisma as unknown as PrismaClient;
    const authenticateCustomer = createAuthenticateCustomer(prisma, cryptoService);
    const optionalAuthenticateCustomer = createOptionalAuthenticateCustomer(prisma, cryptoService);

    app = express();
    app.use(requestIdMiddleware);
    app.use("/api/v1/website/prescriptions", express.json({ limit: "15mb" }));
    app.use(express.json({ limit: "100kb" }));
    app.use(
      "/api/v1/website",
      createWebsiteModuleRouter({
        prisma,
        authenticateCustomer,
        optionalAuthenticateCustomer,
      })
    );

    const authenticateRider = createAuthenticateRider(prisma, cryptoService);
    const authenticateAdmin = createAuthenticateAdmin(prisma, cryptoService);
    app.get("/api/v1/test-rider", authenticateRider, (req, res) => {
      res.status(200).json({ riderId: req.riderAuth?.userId, role: req.riderAuth?.roleName });
    });
    app.get("/api/v1/test-admin", authenticateAdmin, (req, res) => {
      res.status(200).json({
        adminId: req.adminAuth?.userId,
        profiles: req.adminAuth?.profileIds,
      });
    });

    app.use(notFoundHandler);
    app.use(errorHandler);
  });

  it("GET /api/v1/website/health returns { success: true, data: { status: 'ok' } }", async () => {
    const res = await request(app).get("/api/v1/website/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { status: "ok" } });
  });

  it("GET /api/v1/website/categories returns 503 DATABASE_UNAVAILABLE on Prisma P1001", async () => {
    const dbErr = Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:5433"), {
      name: "PrismaClientInitializationError",
      code: "P1001",
    });
    mockPrisma.websiteCategory.findMany.mockRejectedValueOnce(dbErr);

    const res = await request(app).get("/api/v1/website/categories");
    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("DATABASE_UNAVAILABLE");
  });

  it("GET /api/v1/website/products?limit=99 returns 400 VALIDATION_ERROR via @fillcart/validations", async () => {
    const res = await request(app).get("/api/v1/website/products?limit=99");
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("GET /api/v1/website/stores?lat=22.7533&lng=75.8937&sort=distance sorts stores by distanceKm", async () => {
    const res = await request(app).get("/api/v1/website/stores?lat=22.7533&lng=75.8937&sort=distance");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0].slug).toBe("near-store");
    expect(res.body.data[0].distanceKm).toBeLessThan(res.body.data[1].distanceKm);
  });

  it("protects /api/v1/website/cart via Central Auth JWT + SessionFamily state", async () => {
    const unauth = await request(app).get("/api/v1/website/cart");
    expect(unauth.status).toBe(401);
    expect(unauth.body.success).toBe(false);

    const revoked = await request(app)
      .get("/api/v1/website/cart")
      .set("Authorization", `Bearer ${mintToken({ session_id: revokedSessionId })}`);
    expect(revoked.status).toBe(401);
    expect(revoked.body.error.code).toBe("SESSION_REVOKED");

    const ok = await request(app)
      .get("/api/v1/website/cart")
      .set("Authorization", `Bearer ${mintToken()}`);
    expect(ok.status).toBe(200);
    expect(ok.body.success).toBe(true);
    expect(ok.body.data.items).toEqual([]);
  });

  it("allows guest access on optionalAuthenticateCustomer routes like /products/:slug/notify-me", async () => {
    const res = await request(app)
      .post("/api/v1/website/products/oat-milk/notify-me")
      .send({ email: "guest@fillcart.in" });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(mockPrisma.websiteStockNotification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: null, email: "guest@fillcart.in" }),
      })
    );
  });

  it("allows >100kb JSON payloads on /api/v1/website/prescriptions/upload (15mb limit)", async () => {
    const largeBase64 = Buffer.alloc(180 * 1024, "A").toString("base64");
    const res = await request(app)
      .post("/api/v1/website/prescriptions/upload")
      .set("Authorization", `Bearer ${mintToken()}`)
      .send({
        fileName: "rx.pdf",
        fileType: "pdf",
        fileDataBase64: largeBase64,
      });

    // Reaches validation/magic-byte check rather than triggering Express 413 PayloadTooLarge
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_FILE_SIGNATURE");
  });

  it("verifies createAuthenticateRider and createAuthenticateAdmin live session checks", async () => {
    mockPrisma.sessionFamily.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => {
      if (where.id === "sess-rider") {
        return {
          id: "sess-rider",
          userId: riderId,
          isRevoked: false,
          expiresAt: new Date(Date.now() + 60_000),
          user: { status: "ACTIVE", accountType: "RIDER_APPLICANT", role: { name: "RIDER" } },
        };
      }
      if (where.id === "sess-admin") {
        return {
          id: "sess-admin",
          userId: adminId,
          isRevoked: false,
          expiresAt: new Date(Date.now() + 60_000),
          user: {
            status: "ACTIVE",
            accountType: "ADMIN",
            role: { name: "ADMIN" },
            adminProfileAssignments: [{ profileId: "ops-profile-1" }],
          },
        };
      }
      return null;
    });

    const riderRes = await request(app)
      .get("/api/v1/test-rider")
      .set(
        "Authorization",
        `Bearer ${mintToken({
          sub: riderId,
          session_id: "sess-rider",
          aud: "rider-backend",
          account_type: "RIDER_APPLICANT",
        })}`
      );
    expect(riderRes.status).toBe(200);
    expect(riderRes.body).toEqual({ riderId, role: "RIDER" });

    const adminRes = await request(app)
      .get("/api/v1/test-admin")
      .set(
        "Authorization",
        `Bearer ${mintToken({
          sub: adminId,
          session_id: "sess-admin",
          aud: "admin-backend",
          account_type: "ADMIN",
        })}`
      );
    expect(adminRes.status).toBe(200);
    expect(adminRes.body).toEqual({ adminId, profiles: ["ops-profile-1"] });
  });
});
