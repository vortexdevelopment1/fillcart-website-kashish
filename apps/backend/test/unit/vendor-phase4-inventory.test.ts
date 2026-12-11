import { describe, it, expect, beforeEach, vi } from "vitest";
import { VendorInventoryService } from "../../src/modules/vendors/services/vendor-inventory.service.js";

describe("Phase 4 — Vendor Inventory & Products", () => {
  let service: VendorInventoryService;
  let mockRepo: any;

  beforeEach(() => {
    mockRepo = {
      getMetricsSnapshot: vi.fn(),
      findProducts: vi.fn(),
      findProductByBarcode: vi.fn(),
      findProductBySku: vi.fn().mockResolvedValue(null),
      createProductAtomic: vi.fn(),
      updateProductAtomic: vi.fn(),
      updateProductStatus: vi.fn(),
      softDeleteProduct: vi.fn(),
      adjustStockAtomic: vi.fn(),
      bulkUpdateStockAtomic: vi.fn(),
      findStockHistory: vi.fn(),
      updateAlertSettings: vi.fn(),
    };
    service = new VendorInventoryService(mockRepo);
  });

  it("computes inventory metrics (total, inStock, lowStock, outOfStock, expiringSoon)", async () => {
    mockRepo.getMetricsSnapshot.mockResolvedValueOnce({
      products: [
        { currentStock: 50, lowStockThreshold: 10 },
        { currentStock: 5, lowStockThreshold: 10 },
        { currentStock: 0, lowStockThreshold: 10 },
      ],
      expiringSoonCount: 1,
    });

    const metrics = await service.getMetrics("store-1");
    expect(metrics).toEqual({
      totalProducts: 3,
      inStockCount: 2,
      lowStockCount: 1,
      outOfStockCount: 1,
      expiringSoonCount: 1,
    });
  });

  it("rejects duplicate SKU with 409 ConflictError and computes discountPercent on create", async () => {
    mockRepo.findProductBySku.mockResolvedValueOnce({ id: "prod-existing" });
    await expect(
      service.createProduct("store-1", {
        name: "Organic Milk",
        sku: "MILK-1L",
        category: "Dairy",
        subCategory: "Milk",
        unitPackSize: "1 L",
        mrp: 100,
        sellingPrice: 80,
        gstRate: 5,
        stockQuantity: 25,
        lowStockThreshold: 5,
        isAvailable: true,
        images: [],
      })
    ).rejects.toMatchObject({ statusCode: 409, code: "CONFLICT" });

    mockRepo.findProductBySku.mockResolvedValueOnce(null);
    mockRepo.createProductAtomic.mockImplementation(async (p: any) => ({
      id: "prod-1",
      ...p,
      expiryDate: null,
      variants: [],
    }));

    const created = await service.createProduct("store-1", {
      name: "Organic Milk",
      sku: "MILK-1L",
      category: "Dairy",
      subCategory: "Milk",
      unitPackSize: "1 L",
      mrp: 100,
      sellingPrice: 80,
      gstRate: 5,
      stockQuantity: 25,
      lowStockThreshold: 5,
      isAvailable: true,
      images: [],
    });

    expect(created.product.discountPercent).toBe(20);
  });

  it("prevents negative stock reduction with 400 BadRequestError", async () => {
    mockRepo.adjustStockAtomic.mockResolvedValueOnce({
      kind: "INSUFFICIENT_STOCK",
      currentStock: 3,
    });

    await expect(
      service.adjustStock("prod-1", "store-1", {
        adjustmentType: "REDUCE",
        quantity: 10,
        reason: "Damaged",
      })
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("escapes CSV cells and prevents formula injection in exportProductsCsv", async () => {
    mockRepo.findProducts.mockResolvedValueOnce([
      {
        sku: "SKU-1",
        name: "=CMD('calc'), Fresh",
        category: "Vegetables",
        subCategory: "Leafy",
        unitPackSize: "500g",
        mrp: 50,
        sellingPrice: 45,
        currentStock: 10,
        lowStockThreshold: 5,
        isAvailable: true,
      },
    ]);

    const csv = await service.exportProductsCsv("store-1");
    expect(csv).toContain("\"'=CMD('calc'), Fresh\"");
  });
});
