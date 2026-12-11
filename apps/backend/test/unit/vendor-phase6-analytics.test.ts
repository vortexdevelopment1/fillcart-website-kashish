import { describe, it, expect, beforeEach, vi } from "vitest";
import { VendorAnalyticsService } from "../../src/modules/vendors/services/vendor-analytics.service.js";

describe("Phase 6 — Vendor Sales, Revenue & Product Analytics", () => {
  let service: VendorAnalyticsService;
  let mockRepo: any;

  beforeEach(() => {
    mockRepo = {
      getOrdersWithItemsInWindow: vi.fn(),
      getProductForStore: vi.fn(),
      getProductOrderItemsInWindow: vi.fn(),
      getProductStockMovementsInWindow: vi.fn(),
      getPromotionsDiscountAndRefunds: vi.fn(),
    };
    service = new VendorAnalyticsService(mockRepo);
  });

  it("computes sales overview metrics, AOV, itemsSold, and 7-day trend buckets", async () => {
    mockRepo.getOrdersWithItemsInWindow
      .mockResolvedValueOnce([
        {
          status: "COMPLETED",
          totalAmount: 500,
          earnedAmount: 440,
          createdAt: new Date("2026-11-30T10:00:00Z"), // Mon
          items: [{ quantity: 3 }],
        },
        {
          status: "CANCELLED",
          totalAmount: 200,
          earnedAmount: 0,
          createdAt: new Date("2026-11-30T11:00:00Z"),
          items: [{ quantity: 1 }],
        },
      ])
      .mockResolvedValueOnce([
        {
          status: "COMPLETED",
          totalAmount: 250,
          earnedAmount: 220,
          createdAt: new Date("2026-11-23T10:00:00Z"),
          items: [{ quantity: 1 }],
        },
      ]);

    const res = await service.getSalesOverview("store-1", "last_7_days", "revenue");
    expect(res.totalSales).toBe(500);
    expect(res.growthRate).toBe(100);
    expect(res.totalOrders).toBe(1);
    expect(res.itemsSold).toBe(3);
    expect(res.dailyTrend).toHaveLength(7);
  });

  it("computes stock movement summary and daily rows for a product", async () => {
    mockRepo.getProductForStore.mockResolvedValueOnce({
      id: "prod-1",
      name: "Tomato",
      sku: "TOM-1",
      sellingPrice: 40,
      currentStock: 25,
      images: [],
      viewsCount: 100,
      addToCartCount: 25,
    });
    mockRepo.getProductStockMovementsInWindow.mockResolvedValueOnce([
      {
        previousStock: 10,
        quantityDelta: 20,
        newStock: 30,
        createdAt: new Date("2026-11-30T08:00:00Z"),
      },
      {
        previousStock: 30,
        quantityDelta: -5,
        newStock: 25,
        createdAt: new Date("2026-11-30T14:00:00Z"),
      },
    ]);

    const movement = await service.getProductStockMovement("prod-1", "store-1", "last_7_days");
    expect(movement).toMatchObject({
      openingStock: 10,
      stockIn: 20,
      stockOut: 5,
      closingStock: 25,
    });
    expect(movement.dailyMovements).toHaveLength(1);
  });
});
