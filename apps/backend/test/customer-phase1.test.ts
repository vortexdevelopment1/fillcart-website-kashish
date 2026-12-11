import express from "express";
import request from "supertest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { createCustomerModuleRouter } from "../src/modules/customers/routes/index.js";
import { createAddressModuleRouter } from "../src/modules/addresses/routes/index.js";
import { errorHandler } from "../src/middleware/error-handler.js";

function createTestApp(mockPrisma: unknown) {
  const app = express();
  app.use(express.json());

  const fakeAuth: express.RequestHandler = (req, _res, next) => {
    req.customerAuth = {
      userId: "user-1",
      sessionId: "sess-1",
      accountType: "CUSTOMER",
      userStatus: "ACTIVE",
      audience: "customer-app",
      customerId: "cust-1",
    };
    next();
  };

  app.use(
    "/api/v1/customers",
    createCustomerModuleRouter({
      prisma: mockPrisma as never,
      authenticateCustomer: fakeAuth,
    })
  );
  app.use(
    "/api/v1",
    createAddressModuleRouter({
      prisma: mockPrisma as never,
      authenticateCustomer: fakeAuth,
    })
  );

  app.use(errorHandler);
  return app;
}

describe("Customer Backend Phase 1 Endpoints", () => {
  let mockPrisma: Record<string, any>;

  beforeEach(() => {
    mockPrisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: "user-1",
          displayEmail: "cust@fillcart.in",
          emailNormalized: "cust@fillcart.in",
          fullName: "Test Customer",
          phone: "+919876543210",
          status: "ACTIVE",
          createdAt: new Date("2026-01-01T00:00:00Z"),
          customerProfile: {
            id: "cust-1",
            avatarUrl: null,
            dateOfBirth: null,
            gender: null,
            settings: {
              id: "set-1",
              customerId: "cust-1",
              pushNotifications: true,
              emailNotifications: true,
              smsNotifications: true,
              orderUpdates: true,
              promotions: true,
              darkMode: false,
              language: "en",
            },
          },
        }),
        update: vi.fn().mockResolvedValue({
          id: "user-1",
          displayEmail: "cust@fillcart.in",
          emailNormalized: "cust@fillcart.in",
          fullName: "Updated Name",
          phone: "+919876543210",
          status: "ACTIVE",
        }),
      },
      customerProfile: {
        upsert: vi.fn().mockResolvedValue({
          id: "cust-1",
          userId: "user-1",
          avatarUrl: null,
          dateOfBirth: null,
          gender: null,
          settings: {
            id: "set-1",
            customerId: "cust-1",
            pushNotifications: true,
            darkMode: false,
            language: "en",
          },
        }),
        update: vi.fn().mockResolvedValue({
          id: "cust-1",
          avatarUrl: "https://example.com/a.png",
          dateOfBirth: null,
          gender: "male",
        }),
      },
      customerSettings: {
        create: vi.fn().mockResolvedValue({ id: "set-1", pushNotifications: true }),
        upsert: vi.fn().mockResolvedValue({
          id: "set-1",
          customerId: "cust-1",
          pushNotifications: false,
          darkMode: true,
          language: "en",
        }),
      },
      sessionFamily: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      customerAddress: {
        findMany: vi.fn().mockResolvedValue([
          { id: "addr-1", label: "Home", city: "Bengaluru", isDefault: true },
        ]),
        findFirst: vi.fn().mockResolvedValue({
          id: "addr-1",
          customerId: "cust-1",
          label: "Home",
          city: "Bengaluru",
        }),
        create: vi.fn().mockResolvedValue({
          id: "addr-2",
          customerId: "cust-1",
          label: "Work",
          addressLine1: "100 MG Road",
          city: "Bengaluru",
          state: "KA",
          postalCode: "560001",
          isDefault: true,
        }),
        update: vi.fn().mockResolvedValue({
          id: "addr-1",
          label: "Office",
          isDefault: true,
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        delete: vi.fn().mockResolvedValue({ id: "addr-1" }),
      },
      store: {
        count: vi.fn().mockResolvedValue(3),
      },
      $transaction: vi.fn(async (arg: unknown) => {
        if (typeof arg === "function") {
          return arg(mockPrisma);
        }
        return Promise.all(arg as Promise<unknown>[]);
      }),
    };
  });

  it("GET /api/v1/customers/me returns profile", async () => {
    const app = createTestApp(mockPrisma);
    const res = await request(app).get("/api/v1/customers/me");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.customerId).toBe("cust-1");
  });

  it("PATCH /api/v1/customers/me updates profile", async () => {
    const app = createTestApp(mockPrisma);
    const res = await request(app)
      .patch("/api/v1/customers/me")
      .send({ fullName: "Updated Name", gender: "male" });
    expect(res.status).toBe(200);
    expect(res.body.data.fullName).toBe("Updated Name");
  });

  it("DELETE /api/v1/customers/me deactivates account", async () => {
    const app = createTestApp(mockPrisma);
    const res = await request(app).delete("/api/v1/customers/me");
    expect(res.status).toBe(200);
    expect(res.body.data.deactivated).toBe(true);
  });

  it("GET & PATCH /api/v1/customers/me/settings", async () => {
    const app = createTestApp(mockPrisma);
    const getRes = await request(app).get("/api/v1/customers/me/settings");
    expect(getRes.status).toBe(200);

    const patchRes = await request(app)
      .patch("/api/v1/customers/me/settings")
      .send({ pushNotifications: false, darkMode: true });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.darkMode).toBe(true);
  });

  it("POST /api/v1/location/serviceability checks nearby stores", async () => {
    const app = createTestApp(mockPrisma);
    const res = await request(app)
      .post("/api/v1/location/serviceability")
      .send({ latitude: 12.9716, longitude: 77.5946 });
    expect(res.status).toBe(200);
    expect(res.body.data.serviceable).toBe(true);
    expect(res.body.data.nearbyStoresCount).toBe(3);
  });

  it("CRUD /api/v1/addresses works end-to-end", async () => {
    const app = createTestApp(mockPrisma);

    const listRes = await request(app).get("/api/v1/addresses");
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    const createRes = await request(app).post("/api/v1/addresses").send({
      label: "Work",
      addressLine1: "100 MG Road",
      city: "Bengaluru",
      state: "KA",
      postalCode: "560001",
      isDefault: true,
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.id).toBe("addr-2");

    const patchRes = await request(app)
      .patch("/api/v1/addresses/addr-1")
      .send({ label: "Office" });
    expect(patchRes.status).toBe(200);

    const defaultRes = await request(app).patch("/api/v1/addresses/addr-1/default");
    expect(defaultRes.status).toBe(200);

    const delRes = await request(app).delete("/api/v1/addresses/addr-1");
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);
  });
});
