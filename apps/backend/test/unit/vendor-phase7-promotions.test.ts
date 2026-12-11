import { describe, it, expect, beforeEach, vi } from "vitest";
import { VendorPromotionsService } from "../../src/modules/vendors/services/vendor-promotions.service.js";

describe("Phase 7 — Vendor Promotions & Performance", () => {
  let service: VendorPromotionsService;
  let mockRepo: any;

  beforeEach(() => {
    mockRepo = {
      getSummaryStats: vi.fn(),
      listPromotions: vi.fn(),
      findPromotionById: vi.fn(),
      getApplicableCategories: vi.fn(),
      getApplicableProducts: vi.fn(),
      findValidProductIds: vi.fn(),
      findValidCategoryIds: vi.fn(),
      getImpactBaseline: vi.fn(),
      createPromotion: vi.fn(),
      updatePromotion: vi.fn(),
      updateStatus: vi.fn(),
      softDeletePromotion: vi.fn(),
      resolveTargetDetails: vi.fn(),
    };
    service = new VendorPromotionsService(mockRepo);
  });

  it("computes effective promotion status across active, scheduled, paused, and expired windows", () => {
    const now = new Date("2026-12-01T10:00:00Z");

    expect(
      service.computeEffectiveStatus(
        {
          status: "ACTIVE",
          startDate: new Date("2026-12-02T00:00:00Z"),
          endDate: new Date("2026-12-10T00:00:00Z"),
          deletedAt: null,
        },
        now
      )
    ).toBe("SCHEDULED");

    expect(
      service.computeEffectiveStatus(
        {
          status: "PAUSED",
          startDate: new Date("2026-11-25T00:00:00Z"),
          endDate: new Date("2026-12-10T00:00:00Z"),
          deletedAt: null,
        },
        now
      )
    ).toBe("PAUSED");

    expect(
      service.computeEffectiveStatus(
        {
          status: "ACTIVE",
          startDate: new Date("2026-11-20T00:00:00Z"),
          endDate: new Date("2026-11-30T00:00:00Z"),
          deletedAt: null,
        },
        now
      )
    ).toBe("EXPIRED");
  });

  it("rejects promotion creation targeting products not owned by the vendor store", async () => {
    mockRepo.findValidProductIds.mockResolvedValueOnce(new Set(["prod-1"]));

    await expect(
      service.createPromotion("store-1", {
        promotionType: "PERCENTAGE_FLAT",
        offerName: "Winter Deal",
        discountType: "PERCENTAGE",
        discountValue: 15,
        applicableOn: "PRODUCTS",
        categoryIds: [],
        productIds: ["prod-1", "prod-other-store"],
        startDate: new Date(Date.now() - 3600_000).toISOString(),
        endDate: new Date(Date.now() + 86400_000).toISOString(),
      })
    ).rejects.toThrow("Some selected products were not found in your store");

    expect(mockRepo.createPromotion).not.toHaveBeenCalled();
  });

  it("prevents activating an already expired promotion and soft-deletes promotions cleanly", async () => {
    mockRepo.findPromotionById.mockResolvedValueOnce({
      id: "promo-1",
      storeId: "store-1",
      status: "PAUSED",
      startDate: new Date("2025-01-01T00:00:00Z"),
      endDate: new Date("2025-01-10T00:00:00Z"),
      deletedAt: null,
      targets: [],
    });

    await expect(
      service.updatePromotionStatus("store-1", "promo-1", "ACTIVE")
    ).rejects.toThrow("Cannot activate an expired promotion");

    mockRepo.findPromotionById.mockResolvedValueOnce({
      id: "promo-2",
      storeId: "store-1",
      status: "ACTIVE",
      startDate: new Date("2026-11-25T00:00:00Z"),
      endDate: new Date("2026-12-10T00:00:00Z"),
      deletedAt: null,
      targets: [],
    });
    const deletedAt = new Date("2026-12-01T12:00:00Z");
    mockRepo.softDeletePromotion.mockResolvedValueOnce({
      id: "promo-2",
      status: "DELETED",
      deletedAt,
    });

    const delRes = await service.deletePromotion("store-1", "promo-2");
    expect(delRes.deleted).toBe(true);
    expect(delRes.status).toBe("DELETED");
  });

  it("estimates promotion impact and computes performance metrics", async () => {
    mockRepo.findValidProductIds.mockResolvedValueOnce(new Set(["prod-1"]));
    mockRepo.getImpactBaseline.mockResolvedValueOnce({
      products: [{ id: "prod-1", sellingPrice: 200 }],
      recentCompletedOrders: 60,
      recentCompletedRevenue: 24000,
    });

    const impact = await service.estimateImpact("store-1", {
      promotionType: "FLASH_DEAL",
      offerName: "Weekend Flash",
      discountType: "PERCENTAGE",
      discountValue: 20,
      applicableOn: "PRODUCTS",
      categoryIds: [],
      productIds: ["prod-1"],
      startDate: "2026-12-02T00:00:00.000Z",
      endDate: "2026-12-05T00:00:00.000Z",
    });

    expect(impact.affectedProductCount).toBe(1);
    expect(impact.durationDays).toBe(3);
    expect(impact.estimatedAdditionalOrders).toBeGreaterThan(0);
    expect(impact.estimatedRevenueImpact).toBeGreaterThan(impact.estimatedDiscountCost);

    mockRepo.findPromotionById.mockResolvedValueOnce({
      id: "promo-3",
      storeId: "store-1",
      offerName: "Fresh Fruits 10%",
      promotionType: "PERCENTAGE_FLAT",
      discountType: "PERCENTAGE",
      discountValue: 10,
      applicableOn: "CATEGORIES",
      startDate: new Date(Date.now() - 86400_000),
      endDate: new Date(Date.now() + 86400_000 * 5),
      status: "ACTIVE",
      ordersCount: 25,
      revenue: 10000,
      discountGiven: 1000,
      uniqueCustomers: 18,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      targets: [{ id: "t-1", categoryId: "cat-1", productId: null }],
    });
    mockRepo.resolveTargetDetails.mockResolvedValueOnce({
      categories: [{ id: "cat-1", name: "Fruits", slug: "fruits" }],
      products: [],
    });

    const perf = await service.getPromotionPerformance("store-1", "promo-3");
    expect(perf.performance.avgOrderValue).toBe(400);
    expect(perf.performance.netRevenue).toBe(9000);
    expect(perf.performance.roiPercent).toBe(900);
    expect(perf.targets.categories[0]?.name).toBe("Fruits");
  });

  it("rejects promotion creation targeting non-existent category IDs", async () => {
    mockRepo.findValidCategoryIds.mockResolvedValueOnce(new Set(["cat-1"]));

    await expect(
      service.createPromotion("store-1", {
        promotionType: "PERCENTAGE_FLAT",
        offerName: "Category Deal",
        discountType: "PERCENTAGE",
        discountValue: 10,
        applicableOn: "CATEGORIES",
        categoryIds: ["cat-1", "cat-missing"],
        productIds: [],
        startDate: new Date(Date.now() - 3600_000).toISOString(),
        endDate: new Date(Date.now() + 86400_000).toISOString(),
      })
    ).rejects.toThrow("Some selected categories were not found");
  });
});
