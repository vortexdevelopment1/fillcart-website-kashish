import crypto from "node:crypto";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { VendorOrderEventBus } from "../../src/infrastructure/messaging/vendor-events.js";
import { VendorOrdersService } from "../../src/modules/vendors/services/vendor-orders.service.js";

describe("Phase 3 — Vendor Orders State Machine, Packing & Handover", () => {
  let service: VendorOrdersService;
  let mockRepo: any;
  let eventBus: VendorOrderEventBus;
  const secret = "test-handover-otp-secret-min16!";

  beforeEach(() => {
    eventBus = new VendorOrderEventBus();
    mockRepo = {
      findOrders: vi.fn(),
      findOrderByIdForStore: vi.fn(),
      acceptOrderAtomic: vi.fn(),
      rejectOrderAtomic: vi.fn(),
      updatePackingState: vi.fn(),
      markOrderReadyAtomic: vi.fn(),
      handoverOrderAtomic: vi.fn(),
      createSupportIssue: vi.fn(),
    };
    service = new VendorOrdersService(mockRepo, eventBus, secret);
  });

  it("accepts NEW_ORDER cleanly, sets readyBy, and emits SSE order.updated", async () => {
    mockRepo.acceptOrderAtomic.mockResolvedValueOnce("ACCEPTED");
    const chunks: string[] = [];
    eventBus.subscribe("store-1", { writableEnded: false, write: (c: string) => chunks.push(c) } as any);

    const res = await service.acceptOrder("order-1", "store-1", 15);
    expect(res.status).toBe("PREPARING");
    expect(res.prepTimeMinutes).toBe(15);
    expect(chunks[0]).toContain("event: order.updated");
  });

  it("rejects duplicate accept with 409 ConflictError", async () => {
    mockRepo.acceptOrderAtomic.mockResolvedValueOnce("CONFLICT");
    await expect(service.acceptOrder("order-1", "store-1", 15)).rejects.toMatchObject({
      statusCode: 409,
      code: "CONFLICT",
    });
  });

  it("blocks markReadyForPickup with 400 when unpacked items remain", async () => {
    mockRepo.markOrderReadyAtomic.mockResolvedValueOnce("UNPACKED_ITEMS");
    await expect(service.markReadyForPickup("order-1", "store-1")).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it("verifies constant-time 4-digit handover OTP and rejects invalid OTP with 400", async () => {
    const orderId = "order-99";
    const expectedHash = crypto
      .createHmac("sha256", secret)
      .update(`handover:${orderId}:4821`)
      .digest("hex");

    mockRepo.handoverOrderAtomic.mockImplementation(async ({ verifyHash }: any) => {
      if (!verifyHash(expectedHash)) return { kind: "INVALID_OTP" };
      return { kind: "COMPLETED", earnedAmount: 425, completedAt: new Date("2026-12-01T12:00:00Z") };
    });

    await expect(service.handoverOrder(orderId, "store-1", "vendor-1", "0000")).rejects.toMatchObject({
      statusCode: 400,
      code: "OTP_INVALID",
    });

    const ok = await service.handoverOrder(orderId, "store-1", "vendor-1", "4821");
    expect(ok.status).toBe("COMPLETED");
    expect(ok.earnedAmount).toBe(425);
    expect(ok.todaySalesUpdated).toBe(true);
  });

  it("listOrders aggregates tabCounts cleanly and handles support issue with unknown orderId -> 404", async () => {
    mockRepo.findOrders.mockResolvedValueOnce({
      orders: [
        {
          id: "order-1",
          orderCode: "FC2839",
          customerName: "Mohit",
          totalAmount: 520,
          paymentMethod: "PAID_ONLINE",
          category: "Vegetables",
          status: "PREPARING",
          acceptDeadlineAt: null,
          readyBy: new Date(),
          riderName: null,
          riderArrivedAt: null,
          createdAt: new Date(),
          cancellationReason: null,
          cancellationStage: null,
          cancelledAt: null,
          platformCommission: 52,
          earnedAmount: 468,
          items: [{ productName: "Tomato", unit: "1Kg", isPacked: true }],
        },
      ],
      total: 1,
      tabGroups: [
        { status: "PREPARING", _count: { _all: 1 } },
        { status: "COMPLETED", _count: { _all: 4 } },
      ],
    });

    const list = await service.listOrders("store-1", {
      status: "all",
      sortBy: "newest",
      page: 1,
      limit: 20,
    });
    expect(list.tabCounts.all).toBe(5);
    expect(list.tabCounts.preparing).toBe(1);
    expect(list.tabCounts.completed).toBe(4);
    expect(list.orders[0]?.summaryItems).toBe("Tomato 1Kg");

    mockRepo.createSupportIssue.mockResolvedValueOnce(null);
    await expect(
      service.reportIssue("vendor-1", "store-1", {
        orderId: "non-existent",
        issueType: "Missing item",
        description: "Customer reported missing tomato bag",
      })
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});
