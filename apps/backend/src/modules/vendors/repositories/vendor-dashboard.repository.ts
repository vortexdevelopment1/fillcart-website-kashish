import type { PrismaClient } from "../../../database/generated/client/client.js";

export type DashboardPeriod = "today" | "yesterday" | "last_7_days" | "last_30_days";

export function resolvePeriodWindow(period: DashboardPeriod, now = new Date()): {
  start: Date;
  end: Date;
  prevStart: Date;
  prevEnd: Date;
} {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  if (period === "yesterday") {
    const start = new Date(startOfToday.getTime() - 24 * 3600 * 1000);
    const prevStart = new Date(start.getTime() - 24 * 3600 * 1000);
    return { start, end: startOfToday, prevStart, prevEnd: start };
  }

  if (period === "last_7_days") {
    const start = new Date(startOfToday.getTime() - 6 * 24 * 3600 * 1000);
    const prevStart = new Date(start.getTime() - 7 * 24 * 3600 * 1000);
    return { start, end: now, prevStart, prevEnd: start };
  }

  if (period === "last_30_days") {
    const start = new Date(startOfToday.getTime() - 29 * 24 * 3600 * 1000);
    const prevStart = new Date(start.getTime() - 30 * 24 * 3600 * 1000);
    return { start, end: now, prevStart, prevEnd: start };
  }

  // today
  const prevStart = new Date(startOfToday.getTime() - 24 * 3600 * 1000);
  return { start: startOfToday, end: now, prevStart, prevEnd: startOfToday };
}

export class VendorDashboardRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async getDashboardSnapshot(vendorId: string, storeId: string, period: DashboardPeriod) {
    const { start, end, prevStart, prevEnd } = resolvePeriodWindow(period);

    const store = await this.prisma.store.findUniqueOrThrow({
      where: { id: storeId },
      select: {
        id: true,
        storeName: true,
        shopPhotoUrl: true,
        isOnline: true,
        closingTime: true,
        defaultLowStockThreshold: true,
        notifyBeforeDays: true,
      },
    });

    const expiryCutoff = new Date(Date.now() + store.notifyBeforeDays * 24 * 3600 * 1000);

    const [
      currentOrders,
      prevAgg,
      statusGroups,
      unsettledAgg,
      activeProducts,
      expiringCount,
    ] = await Promise.all([
      this.prisma.vendorOrder.findMany({
        where: {
          storeId,
          status: "COMPLETED",
          createdAt: { gte: start, lte: end },
        },
        select: {
          totalAmount: true,
          createdAt: true,
        },
        orderBy: { createdAt: "asc" },
      }),
      this.prisma.vendorOrder.aggregate({
        where: {
          storeId,
          status: "COMPLETED",
          createdAt: { gte: prevStart, lt: prevEnd },
        },
        _sum: { totalAmount: true },
      }),
      this.prisma.vendorOrder.groupBy({
        by: ["status"],
        where: {
          storeId,
          status: { in: ["NEW_ORDER", "PREPARING", "READY_FOR_PICKUP"] },
        },
        _count: { _all: true },
      }),
      this.prisma.vendorEarningTransaction.aggregate({
        where: { vendorId, isSettled: false },
        _sum: { netAmount: true },
      }),
      this.prisma.product.findMany({
        where: { storeId, deletedAt: null },
        select: { currentStock: true, lowStockThreshold: true },
      }),
      this.prisma.product.count({
        where: {
          storeId,
          deletedAt: null,
          expiryDate: { not: null, lte: expiryCutoff },
        },
      }),
    ]);

    return {
      store,
      currentOrders,
      previousSalesTotal: Number(prevAgg._sum.totalAmount ?? 0),
      statusGroups,
      payoutDue: Number(unsettledAgg._sum.netAmount ?? 0),
      activeProducts,
      expiringCount,
    };
  }

  public async updateStoreOnlineStatus(storeId: string, isOnline: boolean) {
    return this.prisma.store.update({
      where: { id: storeId },
      data: { isOnline },
      select: {
        id: true,
        storeName: true,
        isOnline: true,
        closingTime: true,
      },
    });
  }

  public async findPendingOrderAlerts(storeId: string) {
    return this.prisma.vendorOrder.findMany({
      where: {
        storeId,
        status: "NEW_ORDER",
      },
      orderBy: { createdAt: "asc" },
      take: 25,
      select: {
        id: true,
        orderCode: true,
        customerName: true,
        totalAmount: true,
        paymentMethod: true,
        acceptDeadlineAt: true,
        createdAt: true,
        _count: { select: { items: true } },
      },
    });
  }
}
