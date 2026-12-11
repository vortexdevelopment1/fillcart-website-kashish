import crypto from "node:crypto";
import type { VendorOrderEventBus } from "../../../infrastructure/messaging/vendor-events.js";
import {
  VendorDashboardRepository,
  type DashboardPeriod,
} from "../repositories/vendor-dashboard.repository.js";

export class VendorDashboardService {
  constructor(
    private readonly repo: VendorDashboardRepository,
    private readonly eventBus: VendorOrderEventBus
  ) {}

  public async getDashboard(vendorId: string, storeId: string, period: DashboardPeriod) {
    const snap = await this.repo.getDashboardSnapshot(vendorId, storeId, period);

    const totalSales = snap.currentOrders.reduce(
      (sum, o) => sum + Number(o.totalAmount),
      0
    );
    const ordersCount = snap.currentOrders.length;
    const avgOrderValue = ordersCount > 0 ? Number((totalSales / ordersCount).toFixed(2)) : 0;

    let growthPercent = 0;
    if (snap.previousSalesTotal > 0) {
      growthPercent = Number(
        (((totalSales - snap.previousSalesTotal) / snap.previousSalesTotal) * 100).toFixed(1)
      );
    } else if (totalSales > 0) {
      growthPercent = 100;
    }

    // Build 7-bucket trend series cleanly
    const trendPoints = this.buildTrendPoints(snap.currentOrders);

    const statusMap = new Map<string, number>();
    for (const row of snap.statusGroups) {
      statusMap.set(row.status, row._count._all);
    }

    const lowStockCount = snap.activeProducts.filter(
      (p) => p.currentStock > 0 && p.currentStock <= p.lowStockThreshold
    ).length;

    return {
      period,
      store: {
        id: snap.store.id,
        storeName: snap.store.storeName,
        avatarUrl: snap.store.shopPhotoUrl,
        isOnline: snap.store.isOnline,
        closingTime: snap.store.closingTime ?? "9:00 PM",
      },
      salesMetrics: {
        totalSales: Number(totalSales.toFixed(2)),
        growthPercent,
        ordersCount,
        avgOrderValue,
        payoutDue: Number(snap.payoutDue.toFixed(2)),
        trendPoints,
      },
      orderCounts: {
        newOrdersCount: statusMap.get("NEW_ORDER") ?? 0,
        packingOrdersCount: statusMap.get("PREPARING") ?? 0,
        readyOrdersCount: statusMap.get("READY_FOR_PICKUP") ?? 0,
      },
      alerts: {
        lowStockCount,
        expiringCount: snap.expiringCount,
      },
    };
  }

  private buildTrendPoints(orders: Array<{ totalAmount: unknown; createdAt: Date }>): number[] {
    if (orders.length === 0) return [0, 0, 0, 0, 0, 0, 0];

    const buckets = [0, 0, 0, 0, 0, 0, 0];
    const first = orders[0];
    const last = orders[orders.length - 1];
    if (!first || !last) return buckets;

    const minTs = first.createdAt.getTime();
    const maxTs = last.createdAt.getTime();
    const span = Math.max(1, maxTs - minTs);

    for (const o of orders) {
      const idx = Math.min(6, Math.floor(((o.createdAt.getTime() - minTs) / span) * 6.999));
      buckets[idx] = (buckets[idx] ?? 0) + Number(o.totalAmount);
    }
    return buckets.map((v) => Number(v.toFixed(2)));
  }

  public async setStoreStatus(storeId: string, isOnline: boolean) {
    const updated = await this.repo.updateStoreOnlineStatus(storeId, isOnline);

    this.eventBus.publish({
      id: crypto.randomUUID(),
      type: "store.status_changed",
      storeId: updated.id,
      timestamp: new Date().toISOString(),
      data: { isOnline: updated.isOnline },
    });

    return {
      storeId: updated.id,
      storeName: updated.storeName,
      isOnline: updated.isOnline,
      closingTime: updated.closingTime,
    };
  }

  public async getPendingAlerts(storeId: string, now = new Date()) {
    const orders = await this.repo.findPendingOrderAlerts(storeId);
    const nowMs = now.getTime();

    return {
      orders: orders.map((o) => {
        const deadlineMs = o.acceptDeadlineAt
          ? o.acceptDeadlineAt.getTime()
          : o.createdAt.getTime() + 5 * 60 * 1000;
        const acceptTimeLeftSeconds = Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));

        return {
          orderId: o.id,
          orderCode: o.orderCode,
          customerName: o.customerName,
          itemCount: o._count.items,
          totalAmount: Number(o.totalAmount),
          paymentMethod: o.paymentMethod,
          acceptTimeLeftSeconds,
          createdAt: o.createdAt.toISOString(),
        };
      }),
    };
  }
}
