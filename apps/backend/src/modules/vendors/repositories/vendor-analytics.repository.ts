import type { PrismaClient } from "../../../database/generated/client/client.js";

export type AnalyticsDateRange =
  | "today"
  | "yesterday"
  | "last_7_days"
  | "last_30_days"
  | "this_month"
  | "this_year";

export function resolveAnalyticsWindow(dateRange: AnalyticsDateRange, now = new Date()): {
  start: Date;
  end: Date;
  prevStart: Date;
  prevEnd: Date;
} {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  switch (dateRange) {
    case "today": {
      const prevStart = new Date(startOfToday.getTime() - 24 * 3600 * 1000);
      return { start: startOfToday, end: now, prevStart, prevEnd: startOfToday };
    }
    case "yesterday": {
      const start = new Date(startOfToday.getTime() - 24 * 3600 * 1000);
      const prevStart = new Date(start.getTime() - 24 * 3600 * 1000);
      return { start, end: startOfToday, prevStart, prevEnd: start };
    }
    case "last_30_days": {
      const start = new Date(startOfToday.getTime() - 29 * 24 * 3600 * 1000);
      const prevStart = new Date(start.getTime() - 30 * 24 * 3600 * 1000);
      return { start, end: now, prevStart, prevEnd: start };
    }
    case "this_month": {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return { start, end: now, prevStart, prevEnd: start };
    }
    case "this_year": {
      const start = new Date(now.getFullYear(), 0, 1);
      const prevStart = new Date(now.getFullYear() - 1, 0, 1);
      return { start, end: now, prevStart, prevEnd: start };
    }
    case "last_7_days":
    default: {
      const start = new Date(startOfToday.getTime() - 6 * 24 * 3600 * 1000);
      const prevStart = new Date(start.getTime() - 7 * 24 * 3600 * 1000);
      return { start, end: now, prevStart, prevEnd: start };
    }
  }
}

export class VendorAnalyticsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async getOrdersWithItemsInWindow(storeId: string, start: Date, end: Date) {
    return this.prisma.vendorOrder.findMany({
      where: {
        storeId,
        createdAt: { gte: start, lte: end },
      },
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          select: {
            productId: true,
            productName: true,
            quantity: true,
            totalPrice: true,
          },
        },
      },
    });
  }

  public async getProductForStore(productId: string, storeId: string) {
    return this.prisma.product.findFirst({
      where: { id: productId, storeId, deletedAt: null },
      select: {
        id: true,
        name: true,
        sku: true,
        sellingPrice: true,
        currentStock: true,
        images: true,
        viewsCount: true,
        addToCartCount: true,
      },
    });
  }

  public async getProductOrderItemsInWindow(
    productId: string,
    storeId: string,
    start: Date,
    end: Date
  ) {
    return this.prisma.vendorOrderItem.findMany({
      where: {
        productId,
        order: {
          storeId,
          status: "COMPLETED",
          createdAt: { gte: start, lte: end },
        },
      },
      include: {
        order: {
          select: {
            id: true,
            channel: true,
            customerSegment: true,
            createdAt: true,
          },
        },
      },
    });
  }

  public async getProductStockMovementsInWindow(
    productId: string,
    storeId: string,
    start: Date,
    end: Date
  ) {
    return this.prisma.stockMovement.findMany({
      where: {
        productId,
        storeId,
        createdAt: { gte: start, lte: end },
      },
      orderBy: { createdAt: "asc" },
    });
  }

  public async getPromotionsDiscountAndRefunds(
    vendorId: string,
    storeId: string,
    start: Date,
    end: Date
  ) {
    const [promoAgg, refundsAgg] = await Promise.all([
      this.prisma.promotion.aggregate({
        where: {
          storeId,
          deletedAt: null,
          createdAt: { gte: start, lte: end },
        },
        _sum: { discountGiven: true },
      }),
      this.prisma.vendorEarningTransaction.aggregate({
        where: {
          vendorId,
          type: "REFUND",
          createdAt: { gte: start, lte: end },
        },
        _sum: { netAmount: true },
      }),
    ]);

    return {
      discountsGiven: Number(promoAgg._sum.discountGiven ?? 0),
      refunds: Number(refundsAgg._sum.netAmount ?? 0),
    };
  }
}
