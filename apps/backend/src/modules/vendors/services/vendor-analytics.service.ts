import { NotFoundError } from "../../../errors/app-error.js";
import {
  VendorAnalyticsRepository,
  resolveAnalyticsWindow,
  type AnalyticsDateRange,
} from "../repositories/vendor-analytics.repository.js";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const DISPLAY_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export class VendorAnalyticsService {
  constructor(private readonly repo: VendorAnalyticsRepository) {}

  private growthRate(current: number, previous: number): number {
    if (previous > 0) return Number((((current - previous) / previous) * 100).toFixed(1));
    return current > 0 ? 100 : 0;
  }

  private bucketByDayOfWeek(
    records: Array<{ createdAt: Date; value: number }>
  ): Array<{ day: string; value: number }> {
    const map = new Map<string, number>();
    for (const d of DISPLAY_DAYS) map.set(d, 0);

    for (const rec of records) {
      const day = DAY_NAMES[rec.createdAt.getDay()] ?? "Mon";
      map.set(day, Number(((map.get(day) ?? 0) + rec.value).toFixed(2)));
    }
    return DISPLAY_DAYS.map((day) => ({ day, value: map.get(day) ?? 0 }));
  }

  public async getSalesOverview(
    storeId: string,
    dateRange: AnalyticsDateRange,
    metric: "revenue" | "orders"
  ) {
    const { start, end, prevStart, prevEnd } = resolveAnalyticsWindow(dateRange);
    const [curOrders, prevOrders] = await Promise.all([
      this.repo.getOrdersWithItemsInWindow(storeId, start, end),
      this.repo.getOrdersWithItemsInWindow(storeId, prevStart, prevEnd),
    ]);

    const curCompleted = curOrders.filter((o) => o.status === "COMPLETED");
    const prevCompleted = prevOrders.filter((o) => o.status === "COMPLETED");

    const totalSales = curCompleted.reduce((s, o) => s + Number(o.totalAmount), 0);
    const prevSales = prevCompleted.reduce((s, o) => s + Number(o.totalAmount), 0);

    const netRevenue = curCompleted.reduce((s, o) => s + Number(o.earnedAmount), 0);
    const prevNetRevenue = prevCompleted.reduce((s, o) => s + Number(o.earnedAmount), 0);

    const itemsSold = curCompleted.reduce(
      (s, o) => s + o.items.reduce((isum, i) => isum + i.quantity, 0),
      0
    );
    const prevItemsSold = prevCompleted.reduce(
      (s, o) => s + o.items.reduce((isum, i) => isum + i.quantity, 0),
      0
    );

    const avgOrderValue =
      curCompleted.length > 0 ? Number((totalSales / curCompleted.length).toFixed(2)) : 0;
    const prevAov =
      prevCompleted.length > 0 ? Number((prevSales / prevCompleted.length).toFixed(2)) : 0;

    const dailyTrend = this.bucketByDayOfWeek(
      curCompleted.map((o) => ({
        createdAt: o.createdAt,
        value: metric === "orders" ? 1 : Number(o.totalAmount),
      }))
    );

    return {
      dateRange,
      metric,
      totalSales: Number(totalSales.toFixed(2)),
      growthRate: this.growthRate(totalSales, prevSales),
      totalOrders: curCompleted.length,
      ordersGrowth: this.growthRate(curCompleted.length, prevCompleted.length),
      avgOrderValue,
      aovGrowth: this.growthRate(avgOrderValue, prevAov),
      itemsSold,
      itemsGrowth: this.growthRate(itemsSold, prevItemsSold),
      netRevenue: Number(netRevenue.toFixed(2)),
      revenueGrowth: this.growthRate(netRevenue, prevNetRevenue),
      dailyTrend,
    };
  }

  public async getSalesProducts(
    storeId: string,
    dateRange: AnalyticsDateRange,
    page: number,
    limit: number
  ) {
    const { start, end } = resolveAnalyticsWindow(dateRange);
    const orders = await this.repo.getOrdersWithItemsInWindow(storeId, start, end);
    const completed = orders.filter((o) => o.status === "COMPLETED");

    const productAgg = new Map<
      string,
      { productId: string | null; name: string; soldCount: number; revenue: number }
    >();
    const categoryTotals = new Map<string, number>();
    let grandTotal = 0;

    for (const o of completed) {
      const oAmount = Number(o.totalAmount);
      grandTotal += oAmount;
      categoryTotals.set(o.category, (categoryTotals.get(o.category) ?? 0) + oAmount);

      for (const item of o.items) {
        const key = item.productId ?? item.productName;
        const cur = productAgg.get(key) ?? {
          productId: item.productId,
          name: item.productName,
          soldCount: 0,
          revenue: 0,
        };
        cur.soldCount += item.quantity;
        cur.revenue = Number((cur.revenue + Number(item.totalPrice)).toFixed(2));
        productAgg.set(key, cur);
      }
    }

    const sortedProducts = Array.from(productAgg.values()).sort((a, b) => b.revenue - a.revenue);
    const total = sortedProducts.length;
    const pagedProducts = sortedProducts.slice((page - 1) * limit, page * limit);

    const categoryBreakdown = Array.from(categoryTotals.entries()).map(([category, amount]) => ({
      category,
      amount: Number(amount.toFixed(2)),
      percentage: grandTotal > 0 ? Number(((amount / grandTotal) * 100).toFixed(1)) : 0,
    }));

    return {
      topProducts: pagedProducts,
      categoryBreakdown,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  public async getSalesOrders(
    storeId: string,
    dateRange: AnalyticsDateRange,
    page: number,
    limit: number
  ) {
    const { start, end } = resolveAnalyticsWindow(dateRange);
    const orders = await this.repo.getOrdersWithItemsInWindow(storeId, start, end);

    const totalOrders = orders.length;
    const completedOrders = orders.filter((o) => o.status === "COMPLETED").length;
    const cancelledOrders = orders.filter((o) => o.status === "CANCELLED").length;
    const returnedOrders = 0;

    const pagedRecent = orders.slice((page - 1) * limit, page * limit).map((o) => ({
      orderId: o.id,
      orderCode: o.orderCode,
      timestamp: o.createdAt.toISOString(),
      amount: Number(o.totalAmount),
      status: o.status,
      isCompleted: o.status === "COMPLETED",
    }));

    return {
      totalOrders,
      completedOrders,
      cancelledOrders,
      returnedOrders,
      percentages: {
        completed: totalOrders > 0 ? Number(((completedOrders / totalOrders) * 100).toFixed(1)) : 0,
        cancelled: totalOrders > 0 ? Number(((cancelledOrders / totalOrders) * 100).toFixed(1)) : 0,
        returned: 0,
      },
      recentOrders: pagedRecent,
      pagination: {
        page,
        limit,
        total: totalOrders,
        totalPages: Math.max(1, Math.ceil(totalOrders / limit)),
      },
    };
  }

  public async getRevenueAnalytics(
    vendorId: string,
    storeId: string,
    dateRange: AnalyticsDateRange
  ) {
    const { start, end, prevStart, prevEnd } = resolveAnalyticsWindow(dateRange);
    const [curOrders, prevOrders, extra] = await Promise.all([
      this.repo.getOrdersWithItemsInWindow(storeId, start, end),
      this.repo.getOrdersWithItemsInWindow(storeId, prevStart, prevEnd),
      this.repo.getPromotionsDiscountAndRefunds(vendorId, storeId, start, end),
    ]);

    const completed = curOrders.filter((o) => o.status === "COMPLETED");
    const prevCompleted = prevOrders.filter((o) => o.status === "COMPLETED");

    const productRevenue = completed.reduce((s, o) => s + Number(o.itemTotal), 0);
    const platformCommission = completed.reduce((s, o) => s + Number(o.platformCommission), 0);
    const totalSales = completed.reduce((s, o) => s + Number(o.totalAmount), 0);
    const prevSales = prevCompleted.reduce((s, o) => s + Number(o.totalAmount), 0);
    const netEarnings = completed.reduce((s, o) => s + Number(o.earnedAmount), 0);

    const categoryTotals = new Map<string, number>();
    for (const o of completed) {
      categoryTotals.set(o.category, (categoryTotals.get(o.category) ?? 0) + Number(o.totalAmount));
    }

    return {
      dateRange,
      totalSales: Number(totalSales.toFixed(2)),
      growthRate: this.growthRate(totalSales, prevSales),
      netRevenue: Number(netEarnings.toFixed(2)),
      totalEarnings: Number(netEarnings.toFixed(2)),
      discountsGiven: Number(extra.discountsGiven.toFixed(2)),
      refunds: Number(extra.refunds.toFixed(2)),
      trendSeries: {
        revenue: this.bucketByDayOfWeek(
          completed.map((o) => ({ createdAt: o.createdAt, value: Number(o.totalAmount) }))
        ),
        orders: this.bucketByDayOfWeek(
          completed.map((o) => ({ createdAt: o.createdAt, value: 1 }))
        ),
      },
      categoryRevenue: Array.from(categoryTotals.entries()).map(([category, amount]) => ({
        category,
        amount: Number(amount.toFixed(2)),
        percentage: totalSales > 0 ? Number(((amount / totalSales) * 100).toFixed(1)) : 0,
      })),
      earningsBreakdown: {
        productRevenue: Number(productRevenue.toFixed(2)),
        platformCommission: Number(platformCommission.toFixed(2)),
        offersAndDiscounts: Number(extra.discountsGiven.toFixed(2)),
        refunds: Number(extra.refunds.toFixed(2)),
        netEarnings: Number(netEarnings.toFixed(2)),
      },
    };
  }

  public async getProductInsights(
    productId: string,
    storeId: string,
    dateRange: AnalyticsDateRange
  ) {
    const product = await this.repo.getProductForStore(productId, storeId);
    if (!product) throw new NotFoundError("Product not found");

    const { start, end, prevStart, prevEnd } = resolveAnalyticsWindow(dateRange);
    const [curItems, prevItems] = await Promise.all([
      this.repo.getProductOrderItemsInWindow(productId, storeId, start, end),
      this.repo.getProductOrderItemsInWindow(productId, storeId, prevStart, prevEnd),
    ]);

    const unitsSold = curItems.reduce((s, i) => s + i.quantity, 0);
    const prevUnits = prevItems.reduce((s, i) => s + i.quantity, 0);
    const revenue = curItems.reduce((s, i) => s + Number(i.totalPrice), 0);
    const prevRevenue = prevItems.reduce((s, i) => s + Number(i.totalPrice), 0);
    const avgPrice = unitsSold > 0 ? Number((revenue / unitsSold).toFixed(2)) : Number(product.sellingPrice);

    return {
      product: {
        id: product.id,
        name: product.name,
        sku: product.sku,
        price: Number(product.sellingPrice),
        imageUrl: product.images[0] ?? null,
      },
      unitsSold,
      unitsGrowth: this.growthRate(unitsSold, prevUnits),
      revenue: Number(revenue.toFixed(2)),
      revenueGrowth: this.growthRate(revenue, prevRevenue),
      avgPrice,
      salesTrend: this.bucketByDayOfWeek(
        curItems.map((i) => ({ createdAt: i.order.createdAt, value: Number(i.totalPrice) }))
      ),
      stockSummaryPreview: product.currentStock,
      orderCountPreview: new Set(curItems.map((i) => i.orderId)).size,
      demandGrowthPercent: this.growthRate(unitsSold, prevUnits),
    };
  }

  public async getProductStockMovement(
    productId: string,
    storeId: string,
    dateRange: AnalyticsDateRange
  ) {
    const product = await this.repo.getProductForStore(productId, storeId);
    if (!product) throw new NotFoundError("Product not found");

    const { start, end } = resolveAnalyticsWindow(dateRange);
    const movements = await this.repo.getProductStockMovementsInWindow(
      productId,
      storeId,
      start,
      end
    );

    const stockIn = movements
      .filter((m) => m.quantityDelta > 0)
      .reduce((s, m) => s + m.quantityDelta, 0);
    const stockOut = movements
      .filter((m) => m.quantityDelta < 0)
      .reduce((s, m) => s + Math.abs(m.quantityDelta), 0);
    const openingStock =
      movements.length > 0 ? movements[0]!.previousStock : product.currentStock;
    const closingStock =
      movements.length > 0
        ? movements[movements.length - 1]!.newStock
        : product.currentStock;

    const byDate = new Map<
      string,
      { date: string; stockIn: number; stockOut: number; closingStock: number }
    >();
    for (const m of movements) {
      const date = m.createdAt.toISOString().slice(0, 10);
      const cur = byDate.get(date) ?? { date, stockIn: 0, stockOut: 0, closingStock: m.newStock };
      if (m.quantityDelta > 0) cur.stockIn += m.quantityDelta;
      if (m.quantityDelta < 0) cur.stockOut += Math.abs(m.quantityDelta);
      cur.closingStock = m.newStock;
      byDate.set(date, cur);
    }

    return {
      openingStock,
      stockIn,
      stockOut,
      closingStock,
      dailyMovements: Array.from(byDate.values()),
    };
  }

  public async getProductOrderDistribution(
    productId: string,
    storeId: string,
    dateRange: AnalyticsDateRange
  ) {
    const product = await this.repo.getProductForStore(productId, storeId);
    if (!product) throw new NotFoundError("Product not found");

    const { start, end } = resolveAnalyticsWindow(dateRange);
    const items = await this.repo.getProductOrderItemsInWindow(productId, storeId, start, end);

    const totalOrders = new Set(items.map((i) => i.orderId)).size;
    const unitsOrdered = items.reduce((s, i) => s + i.quantity, 0);
    const orderValue = items.reduce((s, i) => s + Number(i.totalPrice), 0);
    const avgUnitsPerOrder =
      totalOrders > 0 ? Number((unitsOrdered / totalOrders).toFixed(2)) : 0;

    const channelMap = new Map<string, number>();
    const sizeBuckets = { "1 Unit": 0, "2 Units": 0, "3-5 Units": 0, "> 5 Units": 0 };

    for (const i of items) {
      const ch = i.order.channel || "APP";
      channelMap.set(ch, (channelMap.get(ch) ?? 0) + 1);
      if (i.quantity === 1) sizeBuckets["1 Unit"]++;
      else if (i.quantity === 2) sizeBuckets["2 Units"]++;
      else if (i.quantity <= 5) sizeBuckets["3-5 Units"]++;
      else sizeBuckets["> 5 Units"]++;
    }

    const totalItemCount = Math.max(1, items.length);

    return {
      totalOrders,
      unitsOrdered,
      orderValue: Number(orderValue.toFixed(2)),
      avgUnitsPerOrder,
      dailyDistribution: this.bucketByDayOfWeek(
        items.map((i) => ({ createdAt: i.order.createdAt, value: 1 }))
      ),
      channels: Array.from(channelMap.entries()).map(([name, count]) => ({
        name,
        count,
        percentage: Number(((count / totalItemCount) * 100).toFixed(1)),
      })),
      orderSizes: Object.entries(sizeBuckets).map(([bucket, orderCount]) => ({
        bucket,
        orderCount,
        percentage: Number(((orderCount / totalItemCount) * 100).toFixed(1)),
      })),
    };
  }

  public async getProductCustomerDemand(
    productId: string,
    storeId: string,
    dateRange: AnalyticsDateRange
  ) {
    const product = await this.repo.getProductForStore(productId, storeId);
    if (!product) throw new NotFoundError("Product not found");

    const { start, end } = resolveAnalyticsWindow(dateRange);
    const items = await this.repo.getProductOrderItemsInWindow(productId, storeId, start, end);

    const ordersCount = new Set(items.map((i) => i.orderId)).size;
    const totalUnits = Math.max(
      1,
      items.reduce((s, i) => s + i.quantity, 0)
    );

    const segmentMap = new Map<string, number>();
    const timeBuckets = new Map<string, number>([
      ["8-11 AM", 0],
      ["11-2 PM", 0],
      ["2-5 PM", 0],
      ["5-8 PM", 0],
      ["8-11 PM", 0],
    ]);

    for (const i of items) {
      const seg = i.order.customerSegment || "REGULAR";
      segmentMap.set(seg, (segmentMap.get(seg) ?? 0) + i.quantity);

      const hr = i.order.createdAt.getHours();
      const slot =
        hr < 11
          ? "8-11 AM"
          : hr < 14
            ? "11-2 PM"
            : hr < 17
              ? "2-5 PM"
              : hr < 20
                ? "5-8 PM"
                : "8-11 PM";
      timeBuckets.set(slot, (timeBuckets.get(slot) ?? 0) + 1);
    }

    const maxSlotCount = Math.max(0, ...timeBuckets.values());

    return {
      demandLevel: ordersCount >= 20 ? "High" : ordersCount >= 5 ? "Medium" : "Low",
      totalViews: product.viewsCount,
      addToCartCount: product.addToCartCount,
      ordersCount,
      demandTrend: this.bucketByDayOfWeek(
        items.map((i) => ({ createdAt: i.order.createdAt, value: i.quantity }))
      ),
      segments: Array.from(segmentMap.entries()).map(([segment, units]) => ({
        segment,
        units,
        percentage: Number(((units / totalUnits) * 100).toFixed(1)),
      })),
      buyingTimes: Array.from(timeBuckets.entries()).map(([slot, count]) => ({
        slot,
        count,
        isPeak: maxSlotCount > 0 && count === maxSlotCount,
      })),
    };
  }
}
