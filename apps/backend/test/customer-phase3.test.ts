import express from "express";
import request from "supertest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { createCartModuleRouter } from "../src/modules/cart/routes/index.js";
import { createCustomerOrdersModuleRouter } from "../src/modules/orders/routes/index.js";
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
    "/api/v1",
    createCartModuleRouter({
      prisma: mockPrisma as never,
      authenticateCustomer: fakeAuth,
    })
  );
  app.use(
    "/api/v1",
    createCustomerOrdersModuleRouter({
      prisma: mockPrisma as never,
      authenticateCustomer: fakeAuth,
    })
  );

  app.use(errorHandler);
  return app;
}

describe("Customer Backend Phase 3 Endpoints", () => {
  let mockPrisma: Record<string, any>;

  beforeEach(() => {
    mockPrisma = {
      customerProfile: {
        upsert: vi.fn().mockResolvedValue({ id: "cust-1" }),
      },
      cart: {
        upsert: vi.fn().mockResolvedValue({
          id: "cart-1",
          deliveryMode: "NOW",
          deliverySlot: null,
          couponCode: null,
          items: [{ id: "ci-1", productId: "prod-1", variantId: "", quantity: 2, unitPrice: 50 }],
        }),
        findUnique: vi.fn().mockResolvedValue({
          id: "cart-1",
          items: [{ id: "ci-1", productId: "prod-1", variantId: "", quantity: 2, unitPrice: 50 }],
          couponCode: null,
          deliverySlot: null,
        }),
        update: vi.fn().mockResolvedValue({
          id: "cart-1",
          deliveryMode: "LATER",
          deliverySlot: "Tomorrow 8-10 AM",
          couponCode: "SAVE40",
          items: [{ id: "ci-1", productId: "prod-1", variantId: "", quantity: 2, unitPrice: 50 }],
        }),
      },
      cartItem: {
        upsert: vi.fn().mockResolvedValue({ id: "ci-1" }),
        update: vi.fn().mockResolvedValue({ id: "ci-1", quantity: 3 }),
        delete: vi.fn().mockResolvedValue({ id: "ci-1" }),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      promotion: {
        findMany: vi.fn().mockResolvedValue([{ id: "promo-1", title: "SAVE40" }]),
      },
      order: {
        create: vi.fn().mockResolvedValue({
          id: "ord-1",
          status: "PLACED",
          grandTotal: 103,
          items: [{ id: "oi-1", productId: "prod-1", quantity: 2, unitPrice: 50 }],
        }),
        findMany: vi.fn().mockResolvedValue([{ id: "ord-1", status: "PLACED" }]),
        findFirst: vi.fn().mockResolvedValue({
          id: "ord-1",
          status: "PLACED",
          grandTotal: 103,
          items: [{ id: "oi-1", productId: "prod-1", quantity: 2, unitPrice: 50 }],
          updatedAt: new Date(),
        }),
        update: vi.fn().mockResolvedValue({ id: "ord-1", status: "CANCELLED" }),
      },
      payment: {
        create: vi.fn().mockResolvedValue({ id: "pay-1", status: "INITIATED" }),
        update: vi.fn().mockResolvedValue({ id: "pay-1", status: "SUCCESS" }),
      },
      refund: {
        create: vi.fn().mockResolvedValue({ id: "ref-1", status: "REQUESTED" }),
      },
      review: {
        create: vi.fn().mockResolvedValue({ id: "rev-1", rating: 5 }),
      },
      subscription: {
        create: vi.fn().mockResolvedValue({ id: "sub-1", status: "ACTIVE" }),
        findMany: vi.fn().mockResolvedValue([{ id: "sub-1", status: "ACTIVE" }]),
        findFirst: vi.fn().mockResolvedValue({ id: "sub-1", status: "ACTIVE" }),
        update: vi.fn().mockResolvedValue({ id: "sub-1", status: "PAUSED" }),
      },
      customerNotification: {
        findMany: vi.fn().mockResolvedValue([{ id: "notif-1", title: "Order Placed" }]),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: vi.fn(async (arg: unknown) => {
        if (typeof arg === "function") return arg(mockPrisma);
        return Promise.all(arg as Promise<unknown>[]);
      }),
    };
  });

  it("Cart & Coupons endpoints", async () => {
    const app = createTestApp(mockPrisma);

    expect((await request(app).get("/api/v1/cart")).status).toBe(200);
    expect(
      (await request(app).post("/api/v1/cart/items").send({ productId: "prod-1", unitPrice: 50 })).status
    ).toBe(201);
    expect((await request(app).patch("/api/v1/cart/items/ci-1").send({ quantity: 3 })).status).toBe(200);
    expect((await request(app).delete("/api/v1/cart/items/ci-1")).status).toBe(200);
    expect((await request(app).patch("/api/v1/cart/delivery-slot").send({ deliveryMode: "LATER" })).status).toBe(200);
    expect((await request(app).get("/api/v1/coupons")).status).toBe(200);
    expect((await request(app).post("/api/v1/cart/coupon").send({ couponCode: "SAVE40" })).status).toBe(200);
    expect((await request(app).delete("/api/v1/cart/coupon")).status).toBe(200);
    expect((await request(app).delete("/api/v1/cart")).status).toBe(200);
  });

  it("Orders, Tracking, Refund & Review endpoints", async () => {
    const app = createTestApp(mockPrisma);

    expect((await request(app).post("/api/v1/orders").send({ paymentMethod: "UPI" })).status).toBe(201);
    expect((await request(app).get("/api/v1/orders")).status).toBe(200);
    expect((await request(app).get("/api/v1/orders/ord-1")).status).toBe(200);
    expect((await request(app).get("/api/v1/orders/ord-1/tracking")).status).toBe(200);
    expect((await request(app).post("/api/v1/orders/ord-1/reorder")).status).toBe(200);
    expect((await request(app).post("/api/v1/orders/ord-1/refund").send({ reason: "Damaged" })).status).toBe(201);
    expect((await request(app).post("/api/v1/orders/ord-1/review").send({ rating: 5 })).status).toBe(201);
    expect((await request(app).post("/api/v1/orders/ord-1/cancel")).status).toBe(200);
  });

  it("Payments, Subscriptions, Notifications & Content endpoints", async () => {
    const app = createTestApp(mockPrisma);

    expect((await request(app).get("/api/v1/payments/methods")).status).toBe(200);
    expect(
      (await request(app).post("/api/v1/payments/initiate").send({ orderId: "ord-1", method: "UPI", amount: 103 })).status
    ).toBe(201);
    expect(
      (await request(app).post("/api/v1/payments/verify").send({ paymentId: "pay-1", status: "SUCCESS" })).status
    ).toBe(200);

    expect(
      (await request(app).post("/api/v1/subscriptions").send({ productId: "prod-1", weekdays: ["MON", "WED"] })).status
    ).toBe(201);
    expect((await request(app).get("/api/v1/subscriptions")).status).toBe(200);
    expect((await request(app).get("/api/v1/subscriptions/sub-1")).status).toBe(200);
    expect((await request(app).patch("/api/v1/subscriptions/sub-1").send({ status: "PAUSED" })).status).toBe(200);
    expect((await request(app).post("/api/v1/subscriptions/sub-1/cancel")).status).toBe(200);

    expect((await request(app).get("/api/v1/notifications")).status).toBe(200);
    expect((await request(app).patch("/api/v1/notifications/notif-1/read")).status).toBe(200);
    expect((await request(app).post("/api/v1/notifications/device-token").send({ token: "fcm-123" })).status).toBe(201);

    expect((await request(app).get("/api/v1/content/faqs")).status).toBe(200);
    expect((await request(app).get("/api/v1/content/about")).status).toBe(200);
    expect((await request(app).get("/api/v1/content/privacy-policy")).status).toBe(200);
    expect((await request(app).get("/api/v1/content/terms")).status).toBe(200);
  });
});
