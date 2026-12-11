import { describe, it, expect, beforeEach, vi } from "vitest";
import { VendorOrderEventBus } from "../../src/infrastructure/messaging/vendor-events.js";
import { VendorDashboardService } from "../../src/modules/vendors/services/vendor-dashboard.service.js";
import { VendorDashboardController } from "../../src/modules/vendors/controllers/vendor-dashboard.controller.js";

describe("Phase 2 — Vendor Dashboard, Store Status & Real-Time SSE", () => {
  let service: VendorDashboardService;
  let mockRepo: any;
  let eventBus: VendorOrderEventBus;

  beforeEach(() => {
    eventBus = new VendorOrderEventBus();
    mockRepo = {
      getDashboardSnapshot: vi.fn().mockResolvedValue({
        store: {
          id: "store-1",
          storeName: "Fresh Mart",
          shopPhotoUrl: "https://storage.fillcart.local/shop.jpg",
          isOnline: true,
          closingTime: "9:00 PM",
          defaultLowStockThreshold: 10,
          notifyBeforeDays: 7,
        },
        currentOrders: [
          { totalAmount: 600, createdAt: new Date("2026-12-01T09:00:00Z") },
          { totalAmount: 400, createdAt: new Date("2026-12-01T11:00:00Z") },
        ],
        previousSalesTotal: 800,
        statusGroups: [
          { status: "NEW_ORDER", _count: { _all: 2 } },
          { status: "PREPARING", _count: { _all: 3 } },
          { status: "READY_FOR_PICKUP", _count: { _all: 1 } },
        ],
        payoutDue: 920.5,
        activeProducts: [
          { currentStock: 5, lowStockThreshold: 10 }, // low stock
          { currentStock: 0, lowStockThreshold: 10 }, // out of stock (not low stock)
          { currentStock: 50, lowStockThreshold: 10 }, // healthy
        ],
        expiringCount: 1,
      }),
      updateStoreOnlineStatus: vi.fn(async (storeId, isOnline) => ({
        id: storeId,
        storeName: "Fresh Mart",
        isOnline,
        closingTime: "9:00 PM",
      })),
      findPendingOrderAlerts: vi.fn().mockResolvedValue([
        {
          id: "order-1",
          orderCode: "FC2839",
          customerName: "Mohit",
          totalAmount: 520,
          paymentMethod: "PAID_ONLINE",
          acceptDeadlineAt: new Date(Date.now() + 90_000),
          createdAt: new Date(),
          _count: { items: 4 },
        },
      ]),
    };

    service = new VendorDashboardService(mockRepo, eventBus);
  });

  it("computes dashboard metrics, growth percent, order counts, and low-stock/expiring alerts", async () => {
    const res = await service.getDashboard("vendor-1", "store-1", "today");

    expect(res.store.storeName).toBe("Fresh Mart");
    expect(res.salesMetrics.totalSales).toBe(1000);
    expect(res.salesMetrics.ordersCount).toBe(2);
    expect(res.salesMetrics.avgOrderValue).toBe(500);
    expect(res.salesMetrics.growthPercent).toBe(25);
    expect(res.salesMetrics.payoutDue).toBe(920.5);
    expect(res.salesMetrics.trendPoints).toHaveLength(7);
    expect(res.orderCounts).toEqual({
      newOrdersCount: 2,
      packingOrdersCount: 3,
      readyOrdersCount: 1,
    });
    expect(res.alerts).toEqual({
      lowStockCount: 1,
      expiringCount: 1,
    });
  });

  it("updates store online status and publishes SSE store.status_changed event", async () => {
    const chunks: string[] = [];
    const mockRes: any = { writableEnded: false, write: (c: string) => chunks.push(c) };
    const unsub = eventBus.subscribe("store-1", mockRes);

    const updated = await service.setStoreStatus("store-1", false);
    expect(updated.isOnline).toBe(false);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toContain("event: store.status_changed");

    unsub();
  });

  it("streams initial connected SSE payload with pending alerts and cleans up on close", async () => {
    const controller = new VendorDashboardController(service, eventBus);
    const writes: string[] = [];
    let closeHandler: (() => void) | undefined;

    const req: any = {
      vendorAuth: { vendorId: "vendor-1", storeId: "store-1" },
      on: vi.fn((event: string, cb: () => void) => {
        if (event === "close") closeHandler = cb;
      }),
    };
    const res: any = {
      writableEnded: false,
      setHeader: vi.fn(),
      flushHeaders: vi.fn(),
      write: vi.fn((chunk: string) => writes.push(chunk)),
    };

    await controller.streamOrders(req, res, vi.fn());
    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "text/event-stream");
    expect(writes[0]).toContain("event: connected");
    expect(writes[0]).toContain("FC2839");
    expect(eventBus.getSubscriberCount("store-1")).toBe(1);

    closeHandler?.();
    expect(eventBus.getSubscriberCount("store-1")).toBe(0);
  });
});
