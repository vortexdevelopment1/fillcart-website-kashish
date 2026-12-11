import crypto from "node:crypto";
import type {
  PrismaClient,
  StockAdjustmentType,
  Prisma,
} from "../../../database/generated/client/client.js";

export class VendorInventoryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async getMetricsSnapshot(storeId: string) {
    const store = await this.prisma.store.findUniqueOrThrow({
      where: { id: storeId },
      select: { notifyBeforeDays: true },
    });

    const expiryCutoff = new Date(Date.now() + store.notifyBeforeDays * 24 * 3600 * 1000);

    const [products, expiringSoonCount] = await Promise.all([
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

    return { products, expiringSoonCount };
  }

  public async findProducts(params: {
    storeId: string;
    q?: string;
    page: number;
    limit: number;
  }) {
    const where: Prisma.ProductWhereInput = {
      storeId: params.storeId,
      deletedAt: null,
      ...(params.q
        ? {
            OR: [
              { name: { contains: params.q, mode: "insensitive" } },
              { category: { contains: params.q, mode: "insensitive" } },
              { subCategory: { contains: params.q, mode: "insensitive" } },
              { sku: { contains: params.q, mode: "insensitive" } },
              { barcode: { contains: params.q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    return this.prisma.product.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { variants: true },
    });
  }

  public async findProductByBarcode(storeId: string, barcode: string) {
    return this.prisma.product.findFirst({
      where: { storeId, barcode, deletedAt: null },
      include: { variants: true },
    });
  }

  public async findProductByIdForStore(productId: string, storeId: string) {
    return this.prisma.product.findFirst({
      where: { id: productId, storeId, deletedAt: null },
      include: { variants: true },
    });
  }

  public async findProductBySku(storeId: string, sku: string) {
    return this.prisma.product.findFirst({
      where: { storeId, sku, deletedAt: null },
      select: { id: true },
    });
  }

  public async createProductAtomic(params: {
    storeId: string;
    name: string;
    brand?: string;
    sku: string;
    barcode?: string;
    category: string;
    subCategory: string;
    unitPackSize: string;
    mrp: number;
    sellingPrice: number;
    discountPercent: number;
    gstRate: number;
    currentStock: number;
    lowStockThreshold: number;
    expiryDate?: Date;
    isAvailable: boolean;
    images: string[];
    variants?: Array<{
      name: string;
      sku?: string;
      mrp: number;
      sellingPrice: number;
      stock: number;
    }>;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const productId = crypto.randomUUID();
      const created = await tx.product.create({
        data: {
          id: productId,
          storeId: params.storeId,
          name: params.name,
          brand: params.brand ?? null,
          sku: params.sku,
          barcode: params.barcode ?? null,
          category: params.category,
          subCategory: params.subCategory,
          unitPackSize: params.unitPackSize,
          mrp: params.mrp,
          sellingPrice: params.sellingPrice,
          discountPercent: params.discountPercent,
          gstRate: params.gstRate,
          currentStock: params.currentStock,
          lowStockThreshold: params.lowStockThreshold,
          expiryDate: params.expiryDate ?? null,
          isAvailable: params.isAvailable,
          images: params.images,
          variants: params.variants?.length
            ? {
                create: params.variants.map((v) => ({
                  id: crypto.randomUUID(),
                  name: v.name,
                  sku: v.sku ?? null,
                  mrp: v.mrp,
                  sellingPrice: v.sellingPrice,
                  stock: v.stock,
                })),
              }
            : undefined,
        },
        include: { variants: true },
      });

      if (params.currentStock > 0) {
        await tx.stockMovement.create({
          data: {
            id: crypto.randomUUID(),
            productId: created.id,
            storeId: params.storeId,
            adjustmentType: "ADD",
            quantityDelta: params.currentStock,
            previousStock: 0,
            newStock: params.currentStock,
            reason: "Initial stock on product publish",
            expiryDate: params.expiryDate ?? null,
          },
        });
      }

      return created;
    });
  }

  public async updateProductAtomic(params: {
    productId: string;
    storeId: string;
    name: string;
    brand?: string;
    sku?: string;
    barcode?: string;
    category: string;
    subCategory: string;
    unitPackSize: string;
    mrp: number;
    sellingPrice: number;
    discountPercent: number;
    gstRate: number;
    currentStock: number;
    lowStockThreshold: number;
    expiryDate?: Date;
    isAvailable: boolean;
    images: string[];
    variants?: Array<{
      name: string;
      sku?: string;
      mrp: number;
      sellingPrice: number;
      stock: number;
    }>;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.product.findFirst({
        where: { id: params.productId, storeId: params.storeId, deletedAt: null },
        select: { id: true, sku: true },
      });
      if (!existing) return null;

      if (params.variants) {
        await tx.productVariant.deleteMany({ where: { productId: params.productId } });
      }

      return tx.product.update({
        where: { id: params.productId },
        data: {
          name: params.name,
          brand: params.brand ?? null,
          sku: params.sku ?? existing.sku,
          barcode: params.barcode ?? null,
          category: params.category,
          subCategory: params.subCategory,
          unitPackSize: params.unitPackSize,
          mrp: params.mrp,
          sellingPrice: params.sellingPrice,
          discountPercent: params.discountPercent,
          gstRate: params.gstRate,
          currentStock: params.currentStock,
          lowStockThreshold: params.lowStockThreshold,
          expiryDate: params.expiryDate ?? null,
          isAvailable: params.isAvailable,
          images: params.images,
          variants: params.variants?.length
            ? {
                create: params.variants.map((v) => ({
                  id: crypto.randomUUID(),
                  name: v.name,
                  sku: v.sku ?? null,
                  mrp: v.mrp,
                  sellingPrice: v.sellingPrice,
                  stock: v.stock,
                })),
              }
            : undefined,
        },
        include: { variants: true },
      });
    });
  }

  public async updateProductStatus(productId: string, storeId: string, isAvailable: boolean) {
    const res = await this.prisma.product.updateMany({
      where: { id: productId, storeId, deletedAt: null },
      data: { isAvailable },
    });
    return res.count > 0;
  }

  public async softDeleteProduct(productId: string, storeId: string) {
    const res = await this.prisma.product.updateMany({
      where: { id: productId, storeId, deletedAt: null },
      data: { deletedAt: new Date(), isAvailable: false },
    });
    return res.count > 0;
  }

  public async adjustStockAtomic(params: {
    productId: string;
    storeId: string;
    adjustmentType: StockAdjustmentType;
    quantity: number;
    reason: string;
    expiryDate?: Date;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: { id: params.productId, storeId: params.storeId, deletedAt: null },
        select: { id: true, currentStock: true },
      });
      if (!product) return { kind: "NOT_FOUND" as const };

      let newStock = product.currentStock;
      let delta = 0;

      if (params.adjustmentType === "ADD") {
        delta = params.quantity;
        newStock = product.currentStock + params.quantity;
      } else if (params.adjustmentType === "REDUCE") {
        if (product.currentStock < params.quantity) {
          return { kind: "INSUFFICIENT_STOCK" as const, currentStock: product.currentStock };
        }
        delta = -params.quantity;
        newStock = product.currentStock - params.quantity;
      } else {
        // CORRECT
        newStock = params.quantity;
        delta = params.quantity - product.currentStock;
      }

      const updated = await tx.product.update({
        where: { id: product.id },
        data: {
          currentStock: newStock,
          ...(params.expiryDate ? { expiryDate: params.expiryDate } : {}),
        },
        select: { id: true, currentStock: true, lowStockThreshold: true, expiryDate: true },
      });

      const movement = await tx.stockMovement.create({
        data: {
          id: crypto.randomUUID(),
          productId: product.id,
          storeId: params.storeId,
          adjustmentType: params.adjustmentType,
          quantityDelta: delta,
          previousStock: product.currentStock,
          newStock,
          reason: params.reason,
          expiryDate: params.expiryDate ?? null,
        },
      });

      return { kind: "OK" as const, product: updated, movement };
    });
  }

  public async bulkUpdateStockAtomic(params: {
    storeId: string;
    items: Array<{ productId: string; newQuantity: number }>;
    note?: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const ids = params.items.map((i) => i.productId);
      const products = await tx.product.findMany({
        where: { id: { in: ids }, storeId: params.storeId, deletedAt: null },
        select: { id: true, currentStock: true },
      });

      const byId = new Map(products.map((p) => [p.id, p]));
      const missingIds = ids.filter((id) => !byId.has(id));
      if (missingIds.length > 0) {
        return { kind: "MISSING_PRODUCTS" as const, missingIds };
      }

      const results: Array<{ productId: string; previousStock: number; newStock: number }> = [];
      for (const item of params.items) {
        const cur = byId.get(item.productId)!;
        const delta = item.newQuantity - cur.currentStock;

        await tx.product.update({
          where: { id: cur.id },
          data: { currentStock: item.newQuantity },
        });

        await tx.stockMovement.create({
          data: {
            id: crypto.randomUUID(),
            productId: cur.id,
            storeId: params.storeId,
            adjustmentType: "CORRECT",
            quantityDelta: delta,
            previousStock: cur.currentStock,
            newStock: item.newQuantity,
            reason: "Bulk stock update",
            note: params.note ?? null,
          },
        });

        results.push({
          productId: cur.id,
          previousStock: cur.currentStock,
          newStock: item.newQuantity,
        });
      }

      return { kind: "OK" as const, updated: results };
    });
  }

  public async findStockHistory(params: {
    productId: string;
    storeId: string;
    since?: Date;
    page: number;
    limit: number;
  }) {
    const product = await this.prisma.product.findFirst({
      where: { id: params.productId, storeId: params.storeId, deletedAt: null },
      select: { id: true, name: true, sku: true, currentStock: true },
    });
    if (!product) return null;

    const where: Prisma.StockMovementWhereInput = {
      productId: params.productId,
      storeId: params.storeId,
      ...(params.since ? { createdAt: { gte: params.since } } : {}),
    };

    const skip = (params.page - 1) * params.limit;
    const [entries, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: params.limit,
      }),
      this.prisma.stockMovement.count({ where }),
    ]);

    return { product, entries, total };
  }

  public async updateAlertSettings(params: {
    storeId: string;
    productId?: string;
    lowStockAlertEnabled: boolean;
    lowStockThreshold: number;
    expiryAlertEnabled: boolean;
    notifyBeforeDays: number;
  }) {
    if (params.productId) {
      const updated = await this.prisma.product.updateMany({
        where: { id: params.productId, storeId: params.storeId, deletedAt: null },
        data: {
          lowStockAlertEnabled: params.lowStockAlertEnabled,
          lowStockThreshold: params.lowStockThreshold,
          expiryAlertEnabled: params.expiryAlertEnabled,
          notifyBeforeDays: params.notifyBeforeDays,
        },
      });
      return updated.count > 0;
    }

    await this.prisma.store.update({
      where: { id: params.storeId },
      data: {
        lowStockAlertEnabled: params.lowStockAlertEnabled,
        defaultLowStockThreshold: params.lowStockThreshold,
        expiryAlertEnabled: params.expiryAlertEnabled,
        notifyBeforeDays: params.notifyBeforeDays,
      },
    });
    return true;
  }
}
