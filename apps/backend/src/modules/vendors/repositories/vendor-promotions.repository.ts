import crypto from "node:crypto";
import type {
  Prisma,
  PrismaClient,
  PromotionApplicableOn,
  PromotionDiscountType,
  PromotionStatus,
  PromotionType,
} from "../../../database/generated/client/client.js";

export type PromotionListFilterStatus = "all" | "ACTIVE" | "SCHEDULED" | "EXPIRED" | "PAUSED";

function buildPromotionStatusWhere(
  storeId: string,
  status: PromotionListFilterStatus,
  now: Date
): Prisma.PromotionWhereInput {
  const base: Prisma.PromotionWhereInput = {
    storeId,
    deletedAt: null,
    status: { not: "DELETED" },
  };

  switch (status) {
    case "ACTIVE":
      return {
        ...base,
        status: { notIn: ["PAUSED", "DELETED", "EXPIRED"] },
        startDate: { lte: now },
        endDate: { gte: now },
      };
    case "SCHEDULED":
      return {
        ...base,
        status: { notIn: ["PAUSED", "DELETED", "EXPIRED"] },
        startDate: { gt: now },
        endDate: { gte: now },
      };
    case "PAUSED":
      return {
        ...base,
        status: "PAUSED",
      };
    case "EXPIRED":
      return {
        storeId,
        deletedAt: null,
        OR: [
          { status: "EXPIRED" },
          {
            status: { notIn: ["PAUSED", "DELETED"] },
            endDate: { lt: now },
          },
        ],
      };
    case "all":
    default:
      return base;
  }
}

export class VendorPromotionsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async getSummaryStats(storeId: string, now: Date) {
    const [activeCount, scheduledCount, pausedCount, expiredCount, totals] = await Promise.all([
      this.prisma.promotion.count({
        where: buildPromotionStatusWhere(storeId, "ACTIVE", now),
      }),
      this.prisma.promotion.count({
        where: buildPromotionStatusWhere(storeId, "SCHEDULED", now),
      }),
      this.prisma.promotion.count({
        where: buildPromotionStatusWhere(storeId, "PAUSED", now),
      }),
      this.prisma.promotion.count({
        where: buildPromotionStatusWhere(storeId, "EXPIRED", now),
      }),
      this.prisma.promotion.aggregate({
        where: {
          storeId,
          deletedAt: null,
          status: { not: "DELETED" },
        },
        _count: { _all: true },
        _sum: {
          ordersCount: true,
          revenue: true,
          discountGiven: true,
        },
      }),
    ]);

    return {
      totalPromotions: totals._count._all,
      activeCount,
      scheduledCount,
      pausedCount,
      expiredCount,
      totalOrders: totals._sum.ordersCount ?? 0,
      totalRevenue: Number(totals._sum.revenue ?? 0),
      totalDiscountGiven: Number(totals._sum.discountGiven ?? 0),
    };
  }

  public async listPromotions(params: {
    storeId: string;
    status: PromotionListFilterStatus;
    page: number;
    limit: number;
    now: Date;
  }) {
    const where = buildPromotionStatusWhere(params.storeId, params.status, params.now);
    const skip = (params.page - 1) * params.limit;

    const [items, total] = await Promise.all([
      this.prisma.promotion.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        skip,
        take: params.limit,
        include: {
          targets: true,
        },
      }),
      this.prisma.promotion.count({ where }),
    ]);

    return { items, total };
  }

  public async findPromotionById(storeId: string, promotionId: string) {
    return this.prisma.promotion.findFirst({
      where: {
        id: promotionId,
        storeId,
        deletedAt: null,
        status: { not: "DELETED" },
      },
      include: {
        targets: true,
      },
    });
  }

  public async getApplicableCategories(storeId: string, search?: string) {
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      select: { categoryIds: true },
    });

    const where: Prisma.CategoryWhereInput = {
      isActive: true,
      ...(store && store.categoryIds.length > 0 ? { id: { in: store.categoryIds } } : {}),
      ...(search
        ? {
            name: {
              contains: search,
              mode: "insensitive",
            },
          }
        : {}),
    };

    return this.prisma.category.findMany({
      where,
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        iconKey: true,
      },
    });
  }

  public async getApplicableProducts(storeId: string, search?: string) {
    const where: Prisma.ProductWhereInput = {
      storeId,
      deletedAt: null,
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { sku: { contains: search, mode: "insensitive" } },
              { brand: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    return this.prisma.product.findMany({
      where,
      orderBy: { name: "asc" },
      take: 100,
      select: {
        id: true,
        name: true,
        sku: true,
        category: true,
        subCategory: true,
        unitPackSize: true,
        mrp: true,
        sellingPrice: true,
        currentStock: true,
        isAvailable: true,
        images: true,
      },
    });
  }

  public async findValidProductIds(storeId: string, productIds: string[]): Promise<Set<string>> {
    if (productIds.length === 0) return new Set();
    const rows = await this.prisma.product.findMany({
      where: {
        storeId,
        deletedAt: null,
        id: { in: productIds },
      },
      select: { id: true },
    });
    return new Set(rows.map((r) => r.id));
  }

  public async findValidCategoryIds(categoryIds: string[]): Promise<Set<string>> {
    if (categoryIds.length === 0) return new Set();
    const rows = await this.prisma.category.findMany({
      where: {
        isActive: true,
        id: { in: categoryIds },
      },
      select: { id: true },
    });
    return new Set(rows.map((r) => r.id));
  }

  public async getImpactBaseline(params: {
    storeId: string;
    applicableOn: PromotionApplicableOn;
    categoryIds: string[];
    productIds: string[];
    lookbackStart: Date;
  }) {
    let categoryNames: string[] = [];
    if (params.applicableOn === "CATEGORIES" && params.categoryIds.length > 0) {
      const cats = await this.prisma.category.findMany({
        where: { id: { in: params.categoryIds } },
        select: { id: true, name: true },
      });
      categoryNames = cats.map((c) => c.name);
    }

    const productWhere: Prisma.ProductWhereInput = {
      storeId: params.storeId,
      deletedAt: null,
      isAvailable: true,
      ...(params.applicableOn === "PRODUCTS"
        ? { id: { in: params.productIds } }
        : params.applicableOn === "CATEGORIES"
          ? {
              OR: [
                { category: { in: params.categoryIds } },
                ...(categoryNames.length > 0 ? [{ category: { in: categoryNames } }] : []),
              ],
            }
          : {}),
    };

    const [products, recentOrderStats] = await Promise.all([
      this.prisma.product.findMany({
        where: productWhere,
        select: {
          id: true,
          sellingPrice: true,
        },
      }),
      this.prisma.vendorOrder.aggregate({
        where: {
          storeId: params.storeId,
          status: "COMPLETED",
          createdAt: { gte: params.lookbackStart },
        },
        _count: { _all: true },
        _sum: { totalAmount: true },
      }),
    ]);

    return {
      products,
      recentCompletedOrders: recentOrderStats._count._all,
      recentCompletedRevenue: Number(recentOrderStats._sum.totalAmount ?? 0),
    };
  }

  public async createPromotion(params: {
    storeId: string;
    promotionType: PromotionType;
    offerName: string;
    discountType: PromotionDiscountType;
    discountValue: number;
    applicableOn: PromotionApplicableOn;
    startDate: Date;
    endDate: Date;
    status: PromotionStatus;
    categoryIds: string[];
    productIds: string[];
  }) {
    const targetData: Array<{ id: string; categoryId?: string; productId?: string }> = [];
    if (params.applicableOn === "CATEGORIES") {
      for (const categoryId of params.categoryIds) {
        targetData.push({ id: crypto.randomUUID(), categoryId });
      }
    } else if (params.applicableOn === "PRODUCTS") {
      for (const productId of params.productIds) {
        targetData.push({ id: crypto.randomUUID(), productId });
      }
    }

    return this.prisma.$transaction(async (tx) => {
      return tx.promotion.create({
        data: {
          id: crypto.randomUUID(),
          storeId: params.storeId,
          offerName: params.offerName,
          promotionType: params.promotionType,
          discountType: params.discountType,
          discountValue: params.discountValue,
          applicableOn: params.applicableOn,
          startDate: params.startDate,
          endDate: params.endDate,
          status: params.status,
          ...(targetData.length > 0 ? { targets: { create: targetData } } : {}),
        },
        include: {
          targets: true,
        },
      });
    });
  }

  public async updatePromotion(params: {
    promotionId: string;
    promotionType: PromotionType;
    offerName: string;
    discountType: PromotionDiscountType;
    discountValue: number;
    applicableOn: PromotionApplicableOn;
    startDate: Date;
    endDate: Date;
    status: PromotionStatus;
    categoryIds: string[];
    productIds: string[];
  }) {
    const targetData: Array<{
      id: string;
      promotionId: string;
      categoryId?: string;
      productId?: string;
    }> = [];

    if (params.applicableOn === "CATEGORIES") {
      for (const categoryId of params.categoryIds) {
        targetData.push({ id: crypto.randomUUID(), promotionId: params.promotionId, categoryId });
      }
    } else if (params.applicableOn === "PRODUCTS") {
      for (const productId of params.productIds) {
        targetData.push({ id: crypto.randomUUID(), promotionId: params.promotionId, productId });
      }
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.promotionTarget.deleteMany({
        where: { promotionId: params.promotionId },
      });

      if (targetData.length > 0) {
        await tx.promotionTarget.createMany({ data: targetData });
      }

      return tx.promotion.update({
        where: { id: params.promotionId },
        data: {
          offerName: params.offerName,
          promotionType: params.promotionType,
          discountType: params.discountType,
          discountValue: params.discountValue,
          applicableOn: params.applicableOn,
          startDate: params.startDate,
          endDate: params.endDate,
          status: params.status,
        },
        include: {
          targets: true,
        },
      });
    });
  }

  public async updateStatus(promotionId: string, status: PromotionStatus) {
    return this.prisma.promotion.update({
      where: { id: promotionId },
      data: { status },
      include: { targets: true },
    });
  }

  public async softDeletePromotion(promotionId: string, deletedAt: Date) {
    return this.prisma.promotion.update({
      where: { id: promotionId },
      data: {
        status: "DELETED",
        deletedAt,
      },
      select: {
        id: true,
        status: true,
        deletedAt: true,
      },
    });
  }

  public async resolveTargetDetails(
    storeId: string,
    targets: Array<{ categoryId: string | null; productId: string | null }>
  ) {
    const categoryIds = Array.from(
      new Set(targets.map((t) => t.categoryId).filter((id): id is string => Boolean(id)))
    );
    const productIds = Array.from(
      new Set(targets.map((t) => t.productId).filter((id): id is string => Boolean(id)))
    );

    const [categories, products] = await Promise.all([
      categoryIds.length > 0
        ? this.prisma.category.findMany({
            where: { id: { in: categoryIds } },
            select: { id: true, name: true, slug: true },
          })
        : Promise.resolve([]),
      productIds.length > 0
        ? this.prisma.product.findMany({
            where: { storeId, id: { in: productIds } },
            select: { id: true, name: true, sku: true, sellingPrice: true },
          })
        : Promise.resolve([]),
    ]);

    return {
      categories,
      products: products.map((p) => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        price: Number(p.sellingPrice),
      })),
    };
  }
}
