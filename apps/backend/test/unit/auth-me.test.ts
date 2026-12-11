import { describe, it, expect, beforeEach, vi } from "vitest";
import express, { type Express } from "express";
import request from "supertest";
import crypto from "node:crypto";
import { validateConfig } from "../../src/config/env.js";
import { requestIdMiddleware, errorHandler } from "../../src/middleware/index.js";
import { CryptoService } from "../../src/modules/auth/services/crypto.service.js";
import { SessionService } from "../../src/modules/auth/services/session.service.js";
import { IdentityService } from "../../src/modules/auth/services/identity.service.js";
import { OtpService } from "../../src/modules/auth/services/otp.service.js";
import { S2SService } from "../../src/modules/auth/services/s2s.service.js";
import { LiveVerificationService } from "../../src/modules/auth/services/live-verification.service.js";
import { AccountLinkingService } from "../../src/modules/auth/services/account-linking.service.js";
import { AuthController } from "../../src/modules/auth/controllers/auth.controller.js";
import { createAuthRouter } from "../../src/modules/auth/routes/auth.routes.js";
import type { PrismaClient } from "../../src/database/generated/client/client.js";

interface MockUserRecord {
  id: string;
  fullName: string;
  displayEmail: string | null;
  emailNormalized: string;
  phone: string | null;
  accountType: "CUSTOMER" | "VENDOR_APPLICANT" | "RIDER_APPLICANT" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED" | "PENDING_APPROVAL";
  passwordHash: string;
  secretHash: string;
  suspensionReason: string | null;
}

interface MockSessionRecord {
  id: string;
  userId: string;
  isRevoked: boolean;
  expiresAt: Date;
}

describe("GET /api/v1/auth/me — Current Authenticated User Endpoint", () => {
  let app: Express;
  let cryptoService: CryptoService;
  let sessionService: SessionService;
  let usersById: Map<string, MockUserRecord>;
  let sessionsById: Map<string, MockSessionRecord>;

  const user1Id = "11111111-1111-4111-8111-111111111111";
  const user2Id = "22222222-2222-4222-8222-222222222222";
  const session1Id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

  function mintCustomToken(overrides: Record<string, unknown> = {}): string {
    const nowSec = Math.floor(Date.now() / 1000);
    return cryptoService.signJwt({
      sub: user1Id,
      iss: "https://auth.fillcart.internal",
      aud: "customer-backend",
      iat: nowSec,
      nbf: nowSec,
      exp: nowSec + 900,
      jti: crypto.randomUUID(),
      token_use: "access",
      session_id: session1Id,
      account_type: "CUSTOMER",
      account_status: "ACTIVE",
      ...overrides,
    });
  }

  beforeEach(() => {
    const config = validateConfig({
      JWT_ISSUER_URL: "https://auth.fillcart.internal",
      JWT_ACTIVE_KID: "k-me-test-1",
      NODE_ENV: "test",
      LOG_LEVEL: "silent",
    });

    usersById = new Map<string, MockUserRecord>([
      [
        user1Id,
        {
          id: user1Id,
          fullName: "Me Endpoint User",
          displayEmail: "MeUser@Example.com",
          emailNormalized: "meuser@example.com",
          phone: "+919876543210",
          accountType: "CUSTOMER",
          status: "ACTIVE",
          passwordHash: "must-never-leak",
          secretHash: "$argon2id$must-never-leak",
          suspensionReason: null,
        },
      ],
      [
        user2Id,
        {
          id: user2Id,
          fullName: "Second User",
          displayEmail: "second@example.com",
          emailNormalized: "second@example.com",
          phone: null,
          accountType: "CUSTOMER",
          status: "ACTIVE",
          passwordHash: "secret-2",
          secretHash: "secret-hash-2",
          suspensionReason: null,
        },
      ],
    ]);

    sessionsById = new Map<string, MockSessionRecord>([
      [
        session1Id,
        {
          id: session1Id,
          userId: user1Id,
          isRevoked: false,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      ],
    ]);

    const mockPrisma = {
      sessionFamily: {
        findUnique: vi.fn(async ({ where, select }: { where: { id: string }; select?: Record<string, boolean> }) => {
          const rec = sessionsById.get(where.id) ?? null;
          if (!rec) return null;
          if (!select) return rec;
          const out: Record<string, unknown> = {};
          for (const key of Object.keys(select)) {
            if (select[key]) {
              out[key] = rec[key as keyof MockSessionRecord];
            }
          }
          return out;
        }),
      },
      user: {
        findUnique: vi.fn(async ({ where, select }: { where: { id: string }; select?: Record<string, boolean> }) => {
          const rec = usersById.get(where.id) ?? null;
          if (!rec) return null;
          if (!select) return rec;
          const out: Record<string, unknown> = {};
          for (const key of Object.keys(select)) {
            if (select[key]) {
              out[key] = rec[key as keyof MockUserRecord];
            }
          }
          return out;
        }),
      },
    } as unknown as PrismaClient;

    cryptoService = new CryptoService(config);
    sessionService = new SessionService(mockPrisma, cryptoService, config.JWT_ISSUER_URL);
    const identityService = new IdentityService(mockPrisma, sessionService);
    const otpService = new OtpService(mockPrisma, "test-otp-hmac-secret-16!");
    const s2sService = new S2SService(mockPrisma, cryptoService);
    const liveVerificationService = new LiveVerificationService(mockPrisma, cryptoService, s2sService);
    const accountLinkingService = new AccountLinkingService(mockPrisma, sessionService);

    const authController = new AuthController(
      cryptoService,
      identityService,
      sessionService,
      otpService,
      liveVerificationService,
      accountLinkingService
    );

    app = express();
    app.use(requestIdMiddleware);
    app.use(express.json());
    app.use("/api/v1/auth", createAuthRouter(authController));
    app.use(errorHandler);
  });

  it("returns 200 with safe user fields, Cache-Control: no-store, and zero sensitive properties for valid Bearer token", async () => {
    const token = sessionService.mintUserAccessToken({
      userId: user1Id,
      sessionId: session1Id,
      accountType: "CUSTOMER",
      status: "ACTIVE",
    });

    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body).toEqual({
      id: user1Id,
      fullName: "Me Endpoint User",
      email: "MeUser@Example.com",
      phone: "+919876543210",
      accountType: "CUSTOMER",
      status: "ACTIVE",
    });
    expect(res.body).not.toHaveProperty("passwordHash");
    expect(res.body).not.toHaveProperty("secretHash");
    expect(res.body).not.toHaveProperty("accessToken");
    expect(res.body).not.toHaveProperty("refreshToken");
    expect(res.body).not.toHaveProperty("suspensionReason");
  });

  it("returns phone: null when user has no phone saved and falls back to emailNormalized if displayEmail is null", async () => {
    const session2Id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const existing = usersById.get(user2Id)!;
    usersById.set(user2Id, { ...existing, displayEmail: null });
    sessionsById.set(session2Id, {
      id: session2Id,
      userId: user2Id,
      isRevoked: false,
      expiresAt: new Date(Date.now() + 3600 * 1000),
    });

    const token = sessionService.mintUserAccessToken({
      userId: user2Id,
      sessionId: session2Id,
      accountType: "CUSTOMER",
      status: "ACTIVE",
    });

    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.email).toBe("second@example.com");
    expect(res.body.phone).toBeNull();
  });

  it("ignores userId query param and only returns token owner's profile", async () => {
    const token = sessionService.mintUserAccessToken({
      userId: user1Id,
      sessionId: session1Id,
      accountType: "CUSTOMER",
      status: "ACTIVE",
    });

    const res = await request(app)
      .get(`/api/v1/auth/me?userId=${user2Id}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(user1Id);
    expect(res.body.email).toBe("MeUser@Example.com");
  });

  it("returns 401 UNAUTHORIZED when Authorization header is missing", async () => {
    const res = await request(app).get("/api/v1/auth/me");

    expect(res.status).toBe(401);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body.error.code).toBe("UNAUTHORIZED");
    expect(res.body.error.requestId).toBeDefined();
  });

  it("returns 401 INVALID_TOKEN for tampered or malformed JWT", async () => {
    const token = mintCustomToken();
    const parts = token.split(".");
    const tampered = `${parts[0]}.${parts[1]}.invalid_signature_bytes`;

    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${tampered}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_TOKEN");
  });

  it("returns 401 TOKEN_EXPIRED when access token is expired", async () => {
    const expiredToken = mintCustomToken({
      iat: Math.floor(Date.now() / 1000) - 1200,
      nbf: Math.floor(Date.now() / 1000) - 1200,
      exp: Math.floor(Date.now() / 1000) - 60,
    });

    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${expiredToken}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("TOKEN_EXPIRED");
  });

  it("returns 401 SESSION_REVOKED when session family has been revoked", async () => {
    sessionsById.set(session1Id, {
      id: session1Id,
      userId: user1Id,
      isRevoked: true,
      expiresAt: new Date(Date.now() + 3600 * 1000),
    });

    const token = mintCustomToken();
    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("SESSION_REVOKED");
  });

  it("returns 401 UNAUTHORIZED when session family does not exist", async () => {
    sessionsById.delete(session1Id);

    const token = mintCustomToken();
    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHORIZED");
  });

  it("returns 403 ACCOUNT_SUSPENDED when user is suspended (matching login/refresh)", async () => {
    const user1 = usersById.get(user1Id)!;
    usersById.set(user1Id, { ...user1, status: "SUSPENDED" });

    const token = mintCustomToken();
    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("ACCOUNT_SUSPENDED");
  });

  it("returns 403 ACCOUNT_DEACTIVATED when user is deactivated (matching login/refresh)", async () => {
    const user1 = usersById.get(user1Id)!;
    usersById.set(user1Id, { ...user1, status: "DEACTIVATED" });

    const token = mintCustomToken();
    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("ACCOUNT_DEACTIVATED");
  });
});
