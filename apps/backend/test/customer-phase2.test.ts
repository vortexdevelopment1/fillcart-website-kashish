import express from "express";
import request from "supertest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { createCatalogModuleRouter } from "../src/modules/catalog/routes/index.js";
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
    createCatalogModuleRouter({
      prisma: mockPrisma as never,
      authenticateCustomer: fakeAuth,
    })
  );

  app.use(errorHandler);
  return app;
}

describe("Customer Backend Phase 2 Endpoints", () => {
  let mockPrisma: Record<string, any>;

  beforeEach(() => {
    mockPrisma = {
      category: {
        findMany: vi.fn().mockResolvedValue([{ id: "cat-1", name: "Groceries", isActive: true }]),
      },
      store: {
        findMany: vi.fn().mockResolvedValue([{ id: "store-1", name: "FreshMart", isOpen: true }]),
        findUnique: vi.fn().mockResolvedValue({
          id: "store-1",
          name: "FreshMart",
          isOpen: true,
          products: [{ id: "prod-1", name: "Milk" }],
        }),
      },
      product: {
        findMany: vi.fn().mockResolvedValue([
          { id: "prod-1", name: "Milk", brand: "Amul", isActive: true },
        ]),
        findFirst: vi.fn().mockResolvedValue({
          id: "prod-1",
          name: "Milk",
          brand: "Amul",
          isActive: true,
        }),
        count: vi.fn().mockResolvedValue(1),
      },
      customerProfile: {
        upsert: vi.fn().mockResolvedValue({ id: "cust-1" }),
      },
      wishlistItem: {
        findMany: vi.fn().mockResolvedValue([{ id: "wish-1", productId: "prod-1" }]),
        upsert: vi.fn().mockResolvedValue({ id: "wish-1", productId: "prod-1" }),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
  });

  it("GET /api/v1/catalog/home returns home feed", async () => {
    const app = createTestApp(mockPrisma);
    const res = await request(app).get("/api/v1/catalog/home");
    expect(res.status).toBe(200);
    expect(res.body.data.categories).toHaveLength(1);
    expect(res.body.data.stores).toHaveLength(1);
    expect(res.body.data.featuredProducts).toHaveLength(1);
  });

  it("GET /api/v1/categories & /categories/:id/products", async () => {
    const app = createTestApp(mockPrisma);
    const catRes = await request(app).get("/api/v1/categories");
    expect(catRes.status).toBe(200);

    const prodRes = await request(app).get("/api/v1/categories/cat-1/products");
    expect(prodRes.status).toBe(200);
    expect(prodRes.body.data.items).toHaveLength(1);
  });

  it("GET /api/v1/brands & /brands/:id/products", async () => {
    const app = createTestApp(mockPrisma);
    const brandsRes = await request(app).get("/api/v1/brands");
    expect(brandsRes.status).toBe(200);
    expect(brandsRes.body.data[0].name).toBe("Amul");

    const prodRes = await request(app).get("/api/v1/brands/Amul/products");
    expect(prodRes.status).toBe(200);
  });

  it("GET /api/v1/products & /products/:id", async () => {
    const app = createTestApp(mockPrisma);
    const listRes = await request(app).get("/api/v1/products");
    expect(listRes.status).toBe(200);

    const detailRes = await request(app).get("/api/v1/products/prod-1");
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.id).toBe("prod-1");
  });

  it("GET /api/v1/search & /search/suggestions", async () => {
    const app = createTestApp(mockPrisma);
    const searchRes = await request(app).get("/api/v1/search?q=Milk");
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.products).toHaveLength(1);

    const sugRes = await request(app).get("/api/v1/search/suggestions?q=Mi");
    expect(sugRes.status).toBe(200);
    expect(sugRes.body.data).toContain("Milk");
  });

  it("GET /api/v1/stores/:storeId returns store details", async () => {
    const app = createTestApp(mockPrisma);
    const res = await request(app).get("/api/v1/stores/store-1");
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe("FreshMart");
  });

  it("GET/POST/DELETE /api/v1/wishlist", async () => {
    const app = createTestApp(mockPrisma);

    const getRes = await request(app).get("/api/v1/wishlist");
    expect(getRes.status).toBe(200);

    const addRes = await request(app).post("/api/v1/wishlist").send({ productId: "prod-1" });
    expect(addRes.status).toBe(201);

    const delRes = await request(app).delete("/api/v1/wishlist/prod-1");
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.removed).toBe(true);
  });
});
