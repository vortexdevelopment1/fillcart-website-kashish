import type {
  PromotionApplicableOn,
  PromotionDiscountType,
  PromotionStatus,
  PromotionType,
} from "../../../database/generated/client/client.js";
import {
  BadRequestError,
  NotFoundError,
  ValidationError,
} from "../../../errors/app-error.js";
import {
  VendorPromotionsRepository,
  type PromotionListFilterStatus,
} from "../repositories/vendor-promotions.repository.js";

export interface PromotionInput {
  promotionType: PromotionType;
  offerName: string;
  discountType: PromotionDiscountType;
  discountValue: number;
  applicableOn: PromotionApplicableOn;
  categoryIds: string[];
  productIds: string[];
  startDate: string;
  endDate: string;
}

interface PromotionRecord {
  id: string;
  storeId: string;
  offerName: string;
  promotionType: PromotionType;
  discountType: PromotionDiscountType;
  discountValue: unknown;
  applicableOn: PromotionApplicableOn;
  startDate: Date;
  endDate: Date;
  status: PromotionStatus;
  ordersCount: number;
  revenue: unknown;
  discountGiven: unknown;
  uniqueCustomers: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  targets: Array<{
    id: string;
    categoryId: string | null;
    productId: string | null;
  }>;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export class VendorPromotionsService {
  constructor(private readonly repo: VendorPromotionsRepository) {}

  public computeEffectiveStatus(
    promo: {
      status: PromotionStatus;
      startDate: Date;
      endDate: Date;
      deletedAt: Date | null;
    },
    now = new Date()
  ): PromotionStatus {
    if (promo.deletedAt || promo.status === "DELETED") {
      return "DELETED";
    }
    if (promo.status === "PAUSED") {
      return "PAUSED";
    }
    if (promo.status === "EXPIRED" || promo.endDate < now) {
      return "EXPIRED";
    }
    if (promo.startDate > now) {
      return "SCHEDULED";
    }
    return "ACTIVE";
  }

  private resolvePersistedStatus(
    startDate: Date,
    endDate: Date,
    existingStatus?: PromotionStatus,
    now = new Date()
  ): PromotionStatus {
    if (endDate < now) return "EXPIRED";
    if (existingStatus === "PAUSED") return "PAUSED";
    if (startDate > now) return "SCHEDULED";
    return "ACTIVE";
  }

  private serializePromotion(promo: PromotionRecord, now = new Date()) {
    const categoryIds = promo.targets
      .map((t) => t.categoryId)
      .filter((id): id is string => Boolean(id));
    const productIds = promo.targets
      .map((t) => t.productId)
      .filter((id): id is string => Boolean(id));

    return {
      id: promo.id,
      offerName: promo.offerName,
      promotionType: promo.promotionType,
      discountType: promo.discountType,
      discountValue: Number(promo.discountValue),
      applicableOn: promo.applicableOn,
      categoryIds,
      productIds,
      startDate: promo.startDate.toISOString(),
      endDate: promo.endDate.toISOString(),
      status: this.computeEffectiveStatus(promo, now),
      metrics: {
        ordersCount: promo.ordersCount,
        revenue: Number(promo.revenue),
        discountGiven: Number(promo.discountGiven),
        uniqueCustomers: promo.uniqueCustomers,
      },
      createdAt: promo.createdAt.toISOString(),
      updatedAt: promo.updatedAt.toISOString(),
    };
  }

  private async validateTargets(
    storeId: string,
    applicableOn: PromotionApplicableOn,
    categoryIds: string[],
    productIds: string[]
  ): Promise<{ categoryIds: string[]; productIds: string[] }> {
    const uniqueCategoryIds = Array.from(new Set(categoryIds));
    const uniqueProductIds = Array.from(new Set(productIds));

    if (applicableOn === "CATEGORIES") {
      if (uniqueCategoryIds.length === 0) {
        throw new ValidationError("Select at least one category for category-targeted promotions", [
          { field: "body.categoryIds", message: "At least one categoryId is required" },
        ]);
      }

      const validCategoryIds = await this.repo.findValidCategoryIds(uniqueCategoryIds);
      const invalidCategories = uniqueCategoryIds.filter((id) => !validCategoryIds.has(id));
      if (invalidCategories.length > 0) {
        throw new ValidationError("Some selected categories were not found", [
          {
            field: "body.categoryIds",
            message: `Invalid category IDs: ${invalidCategories.join(", ")}`,
          },
        ]);
      }
    }

    if (applicableOn === "PRODUCTS") {
      if (uniqueProductIds.length === 0) {
        throw new ValidationError("Select at least one product for product-targeted promotions", [
          { field: "body.productIds", message: "At least one productId is required" },
        ]);
      }

      const validProductIds = await this.repo.findValidProductIds(storeId, uniqueProductIds);
      const invalidIds = uniqueProductIds.filter((id) => !validProductIds.has(id));
      if (invalidIds.length > 0) {
        throw new ValidationError("Some selected products were not found in your store", [
          {
            field: "body.productIds",
            message: `Invalid or unavailable product IDs: ${invalidIds.join(", ")}`,
          },
        ]);
      }
    }

    return {
      categoryIds: applicableOn === "CATEGORIES" ? uniqueCategoryIds : [],
      productIds: applicableOn === "PRODUCTS" ? uniqueProductIds : [],
    };
  }

  public async getSummary(storeId: string) {
    const now = new Date();
    return this.repo.getSummaryStats(storeId, now);
  }

  public async listPromotions(
    storeId: string,
    query: { status: PromotionListFilterStatus; page: number; limit: number }
  ) {
    const now = new Date();
    const { items, total } = await this.repo.listPromotions({
      storeId,
      status: query.status,
      page: query.page,
      limit: query.limit,
      now,
    });

    return {
      items: items.map((promo) => this.serializePromotion(promo, now)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  public async getApplicableTargets(
    storeId: string,
    query: { type: "categories" | "products"; search?: string }
  ) {
    if (query.type === "categories") {
      const categories = await this.repo.getApplicableCategories(storeId, query.search);
      return { type: "categories" as const, items: categories };
    }

    const products = await this.repo.getApplicableProducts(storeId, query.search);
    return {
      type: "products" as const,
      items: products.map((p) => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        category: p.category,
        subCategory: p.subCategory,
        unitPackSize: p.unitPackSize,
        mrp: Number(p.mrp),
        price: Number(p.sellingPrice),
        currentStock: p.currentStock,
        isAvailable: p.isAvailable,
        imageUrl: p.images[0] ?? null,
      })),
    };
  }

  public async estimateImpact(storeId: string, input: PromotionInput) {
    const targets = await this.validateTargets(
      storeId,
      input.applicableOn,
      input.categoryIds,
      input.productIds
    );

    const startDate = new Date(input.startDate);
    const endDate = new Date(input.endDate);
    const durationDays = Math.max(
      1,
      Math.ceil((endDate.getTime() - startDate.getTime()) / (24 * 3600 * 1000))
    );

    const lookbackStart = new Date(Date.now() - 30 * 24 * 3600 * 1000);
    const baseline = await this.repo.getImpactBaseline({
      storeId,
      applicableOn: input.applicableOn,
      categoryIds: targets.categoryIds,
      productIds: targets.productIds,
      lookbackStart,
    });

    const affectedProductCount = baseline.products.length;
    const avgProductPrice =
      affectedProductCount > 0
        ? baseline.products.reduce((sum, p) => sum + Number(p.sellingPrice), 0) /
          affectedProductCount
        : 200;

    const effectiveDiscountPercent =
      input.discountType === "PERCENTAGE"
        ? Math.min(100, input.discountValue)
        : Math.min(80, (input.discountValue / Math.max(1, avgProductPrice)) * 100);

    // Heuristic baseline: daily store order rate scaled by discount attractiveness (capped)
    const dailyBaselineOrders =
      baseline.recentCompletedOrders > 0 ? baseline.recentCompletedOrders / 30 : 4;
    const estimatedOrderLiftPercent = round2(
      Math.min(45, Math.max(5, effectiveDiscountPercent * 0.9))
    );
    const estimatedAdditionalOrders = Math.max(
      1,
      Math.round(dailyBaselineOrders * durationDays * (estimatedOrderLiftPercent / 100))
    );

    const avgOrderValue =
      baseline.recentCompletedOrders > 0
        ? baseline.recentCompletedRevenue / baseline.recentCompletedOrders
        : Math.max(avgProductPrice * 2, 250);

    const estimatedGrossRevenueImpact = round2(estimatedAdditionalOrders * avgOrderValue);
    const estimatedDiscountCost = round2(
      input.discountType === "PERCENTAGE"
        ? estimatedGrossRevenueImpact * (effectiveDiscountPercent / 100)
        : estimatedAdditionalOrders * Math.min(input.discountValue, avgOrderValue)
    );
    const estimatedNetRevenueImpact = round2(estimatedGrossRevenueImpact - estimatedDiscountCost);

    return {
      affectedProductCount,
      durationDays,
      estimatedOrderLiftPercent,
      estimatedAdditionalOrders,
      estimatedRevenueImpact: estimatedGrossRevenueImpact,
      estimatedDiscountCost,
      estimatedNetRevenueImpact,
    };
  }

  public async createPromotion(storeId: string, input: PromotionInput) {
    const targets = await this.validateTargets(
      storeId,
      input.applicableOn,
      input.categoryIds,
      input.productIds
    );

    const now = new Date();
    const startDate = new Date(input.startDate);
    const endDate = new Date(input.endDate);
    const status = this.resolvePersistedStatus(startDate, endDate, undefined, now);

    const created = await this.repo.createPromotion({
      storeId,
      promotionType: input.promotionType,
      offerName: input.offerName,
      discountType: input.discountType,
      discountValue: input.discountValue,
      applicableOn: input.applicableOn,
      startDate,
      endDate,
      status,
      categoryIds: targets.categoryIds,
      productIds: targets.productIds,
    });

    return { promotion: this.serializePromotion(created, now) };
  }

  public async updatePromotion(storeId: string, promotionId: string, input: PromotionInput) {
    const existing = await this.repo.findPromotionById(storeId, promotionId);
    if (!existing) {
      throw new NotFoundError("Promotion");
    }

    const targets = await this.validateTargets(
      storeId,
      input.applicableOn,
      input.categoryIds,
      input.productIds
    );

    const now = new Date();
    const startDate = new Date(input.startDate);
    const endDate = new Date(input.endDate);
    const status = this.resolvePersistedStatus(startDate, endDate, existing.status, now);

    const updated = await this.repo.updatePromotion({
      promotionId,
      promotionType: input.promotionType,
      offerName: input.offerName,
      discountType: input.discountType,
      discountValue: input.discountValue,
      applicableOn: input.applicableOn,
      startDate,
      endDate,
      status,
      categoryIds: targets.categoryIds,
      productIds: targets.productIds,
    });

    return { promotion: this.serializePromotion(updated, now) };
  }

  public async updatePromotionStatus(
    storeId: string,
    promotionId: string,
    requestedStatus: "ACTIVE" | "PAUSED"
  ) {
    const existing = await this.repo.findPromotionById(storeId, promotionId);
    if (!existing) {
      throw new NotFoundError("Promotion");
    }

    const now = new Date();
    if (requestedStatus === "ACTIVE" && existing.endDate < now) {
      throw new BadRequestError(
        "Cannot activate an expired promotion. Extend the end date first."
      );
    }

    const nextStatus: PromotionStatus =
      requestedStatus === "PAUSED"
        ? "PAUSED"
        : existing.startDate > now
          ? "SCHEDULED"
          : "ACTIVE";

    const updated = await this.repo.updateStatus(promotionId, nextStatus);
    return { promotion: this.serializePromotion(updated, now) };
  }

  public async deletePromotion(storeId: string, promotionId: string) {
    const existing = await this.repo.findPromotionById(storeId, promotionId);
    if (!existing) {
      throw new NotFoundError("Promotion");
    }

    const deleted = await this.repo.softDeletePromotion(promotionId, new Date());
    return {
      deleted: true,
      id: deleted.id,
      status: deleted.status,
      deletedAt: deleted.deletedAt?.toISOString() ?? null,
    };
  }

  public async getPromotionPerformance(storeId: string, promotionId: string) {
    const existing = await this.repo.findPromotionById(storeId, promotionId);
    if (!existing) {
      throw new NotFoundError("Promotion");
    }

    const now = new Date();
    const targets = await this.repo.resolveTargetDetails(storeId, existing.targets);
    const revenue = Number(existing.revenue);
    const discountGiven = Number(existing.discountGiven);
    const ordersCount = existing.ordersCount;

    const avgOrderValue = ordersCount > 0 ? round2(revenue / ordersCount) : 0;
    const netRevenue = round2(revenue - discountGiven);
    const roiPercent =
      discountGiven > 0 ? round2(((revenue - discountGiven) / discountGiven) * 100) : 0;

    return {
      promotion: this.serializePromotion(existing, now),
      targets,
      performance: {
        ordersCount,
        revenue,
        discountGiven,
        netRevenue,
        uniqueCustomers: existing.uniqueCustomers,
        avgOrderValue,
        roiPercent,
      },
    };
  }
}
