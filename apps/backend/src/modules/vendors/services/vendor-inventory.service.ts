import crypto from "node:crypto";
import type { StockAdjustmentType } from "../../../database/generated/client/client.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../../../errors/app-error.js";
import { VendorInventoryRepository } from "../repositories/vendor-inventory.repository.js";

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  // Prevent CSV formula injection (=, +, -, @) when opened in Excel/Sheets
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (safe.includes(",") || safe.includes('"') || safe.includes("\n")) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export class VendorInventoryService {
  constructor(private readonly repo: VendorInventoryRepository) {}

  private serializeProduct(p: {
    id: string;
    name: string;
    brand: string | null;
    sku: string;
    barcode: string | null;
    category: string;
    subCategory: string;
    unitPackSize: string;
    mrp: unknown;
    sellingPrice: unknown;
    discountPercent: number;
    gstRate: number;
    currentStock: number;
    lowStockThreshold: number;
    expiryDate: Date | null;
    isAvailable: boolean;
    images: string[];
    variants?: Array<{
      id: string;
      name: string;
      sku: string | null;
      mrp: unknown;
      sellingPrice: unknown;
      stock: number;
    }>;
  }) {
    const isOutOfStock = p.currentStock === 0;
    const isLowStock = p.currentStock > 0 && p.currentStock <= p.lowStockThreshold;
    return {
      id: p.id,
      name: p.name,
      brand: p.brand,
      sku: p.sku,
      barcode: p.barcode,
      category: p.category,
      subCategory: p.subCategory,
      unitPackSize: p.unitPackSize,
      mrp: Number(p.mrp),
      price: Number(p.sellingPrice),
      discountPercent: p.discountPercent,
      gstRate: p.gstRate,
      currentStock: p.currentStock,
      lowStockThreshold: p.lowStockThreshold,
      expiryDate: p.expiryDate?.toISOString() ?? null,
      isAvailable: p.isAvailable,
      isLowStock,
      isOutOfStock,
      imageUrl: p.images[0] ?? null,
      images: p.images,
      variants:
        p.variants?.map((v) => ({
          id: v.id,
          name: v.name,
          sku: v.sku,
          mrp: Number(v.mrp),
          sellingPrice: Number(v.sellingPrice),
          stock: v.stock,
        })) ?? [],
    };
  }

  public async getMetrics(storeId: string) {
    const { products, expiringSoonCount } = await this.repo.getMetricsSnapshot(storeId);
    let inStockCount = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    for (const p of products) {
      if (p.currentStock === 0) {
        outOfStockCount++;
      } else {
        inStockCount++;
        if (p.currentStock <= p.lowStockThreshold) {
          lowStockCount++;
        }
      }
    }

    return {
      totalProducts: products.length,
      inStockCount,
      lowStockCount,
      outOfStockCount,
      expiringSoonCount,
    };
  }

  public async listProducts(
    storeId: string,
    query: { filter: "all" | "in_stock" | "low_stock"; q?: string; page: number; limit: number }
  ) {
    const all = await this.repo.findProducts({
      storeId,
      q: query.q,
      page: query.page,
      limit: query.limit,
    });

    const serialized = all.map((p) => this.serializeProduct(p));
    const counts = {
      all: serialized.length,
      inStock: serialized.filter((p) => p.currentStock > 0).length,
      lowStock: serialized.filter((p) => p.isLowStock).length,
    };

    const filtered =
      query.filter === "in_stock"
        ? serialized.filter((p) => p.currentStock > 0)
        : query.filter === "low_stock"
          ? serialized.filter((p) => p.isLowStock)
          : serialized;

    const total = filtered.length;
    const start = (query.page - 1) * query.limit;
    const paged = filtered.slice(start, start + query.limit);

    return {
      products: paged,
      counts,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  public async lookupBarcode(storeId: string, code: string) {
    const product = await this.repo.findProductByBarcode(storeId, code.trim());
    if (!product) {
      throw new NotFoundError("No product found for this barcode");
    }
    return { product: this.serializeProduct(product) };
  }

  public async extractFromPhotos(frontImageUrl: string, backImageUrl?: string) {
    return {
      extracted: {
        name: null,
        brand: null,
        unitPackSize: null,
        mrp: null,
        frontImageUrl,
        backImageUrl: backImageUrl ?? null,
      },
      source: "ocr_ready_stub",
    };
  }

  public async createProduct(
    storeId: string,
    data: {
      name: string;
      brand?: string;
      sku?: string;
      barcode?: string;
      category: string;
      subCategory: string;
      unitPackSize: string;
      mrp: number;
      sellingPrice: number;
      gstRate: number;
      stockQuantity: number;
      lowStockThreshold: number;
      expiryDate?: string;
      isAvailable: boolean;
      images: string[];
      variants?: Array<{
        name: string;
        sku?: string;
        mrp: number;
        sellingPrice: number;
        stock: number;
      }>;
    }
  ) {
    const sku =
      data.sku?.trim() ||
      `SKU-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

    const duplicate = await this.repo.findProductBySku(storeId, sku);
    if (duplicate) {
      throw new ConflictError(`A product with SKU "${sku}" already exists in this store`);
    }

    const discountPercent =
      data.mrp > 0 ? Math.max(0, Math.round(((data.mrp - data.sellingPrice) / data.mrp) * 100)) : 0;

    const created = await this.repo.createProductAtomic({
      storeId,
      name: data.name,
      brand: data.brand,
      sku,
      barcode: data.barcode,
      category: data.category,
      subCategory: data.subCategory,
      unitPackSize: data.unitPackSize,
      mrp: data.mrp,
      sellingPrice: data.sellingPrice,
      discountPercent,
      gstRate: data.gstRate,
      currentStock: data.stockQuantity,
      lowStockThreshold: data.lowStockThreshold,
      expiryDate: data.expiryDate ? new Date(data.expiryDate) : undefined,
      isAvailable: data.isAvailable,
      images: data.images,
      variants: data.variants,
    });

    return { product: this.serializeProduct(created) };
  }

  public async updateProduct(
    productId: string,
    storeId: string,
    data: {
      name: string;
      brand?: string;
      sku?: string;
      barcode?: string;
      category: string;
      subCategory: string;
      unitPackSize: string;
      mrp: number;
      sellingPrice: number;
      gstRate: number;
      stockQuantity: number;
      lowStockThreshold: number;
      expiryDate?: string;
      isAvailable: boolean;
      images: string[];
      variants?: Array<{
        name: string;
        sku?: string;
        mrp: number;
        sellingPrice: number;
        stock: number;
      }>;
    }
  ) {
    const trimmedSku = data.sku?.trim();
    if (trimmedSku) {
      const duplicate = await this.repo.findProductBySku(storeId, trimmedSku);
      if (duplicate && duplicate.id !== productId) {
        throw new ConflictError(`A product with SKU "${trimmedSku}" already exists in this store`);
      }
    }

    const discountPercent =
      data.mrp > 0 ? Math.max(0, Math.round(((data.mrp - data.sellingPrice) / data.mrp) * 100)) : 0;

    const updated = await this.repo.updateProductAtomic({
      productId,
      storeId,
      name: data.name,
      brand: data.brand,
      sku: data.sku,
      barcode: data.barcode,
      category: data.category,
      subCategory: data.subCategory,
      unitPackSize: data.unitPackSize,
      mrp: data.mrp,
      sellingPrice: data.sellingPrice,
      discountPercent,
      gstRate: data.gstRate,
      currentStock: data.stockQuantity,
      lowStockThreshold: data.lowStockThreshold,
      expiryDate: data.expiryDate ? new Date(data.expiryDate) : undefined,
      isAvailable: data.isAvailable,
      images: data.images,
      variants: data.variants,
    });

    if (!updated) throw new NotFoundError("Product not found");
    return { product: this.serializeProduct(updated) };
  }

  public async setProductStatus(productId: string, storeId: string, isAvailable: boolean) {
    const ok = await this.repo.updateProductStatus(productId, storeId, isAvailable);
    if (!ok) throw new NotFoundError("Product not found");
    return { productId, isAvailable };
  }

  public async deleteProduct(productId: string, storeId: string) {
    const ok = await this.repo.softDeleteProduct(productId, storeId);
    if (!ok) throw new NotFoundError("Product not found");
    return { deleted: true, productId };
  }

  public async exportProductsCsv(storeId: string): Promise<string> {
    const products = await this.repo.findProducts({ storeId, page: 1, limit: 10000 });
    const header = [
      "SKU",
      "Name",
      "Category",
      "SubCategory",
      "UnitPackSize",
      "MRP",
      "SellingPrice",
      "CurrentStock",
      "LowStockThreshold",
      "Available",
    ].join(",");

    const rows = products.map((p) =>
      [
        escapeCsvCell(p.sku),
        escapeCsvCell(p.name),
        escapeCsvCell(p.category),
        escapeCsvCell(p.subCategory),
        escapeCsvCell(p.unitPackSize),
        escapeCsvCell(p.mrp),
        escapeCsvCell(p.sellingPrice),
        escapeCsvCell(p.currentStock),
        escapeCsvCell(p.lowStockThreshold),
        escapeCsvCell(p.isAvailable),
      ].join(",")
    );

    return [header, ...rows].join("\n");
  }

  public async adjustStock(
    productId: string,
    storeId: string,
    input: {
      adjustmentType: StockAdjustmentType;
      quantity: number;
      reason: string;
      expiryDate?: string;
    }
  ) {
    const result = await this.repo.adjustStockAtomic({
      productId,
      storeId,
      adjustmentType: input.adjustmentType,
      quantity: input.quantity,
      reason: input.reason,
      expiryDate: input.expiryDate ? new Date(input.expiryDate) : undefined,
    });

    if (result.kind === "NOT_FOUND") throw new NotFoundError("Product not found");
    if (result.kind === "INSUFFICIENT_STOCK") {
      throw new BadRequestError(
        `Cannot reduce stock below 0 (current stock: ${result.currentStock})`
      );
    }

    return {
      productId: result.product.id,
      currentStock: result.product.currentStock,
      movement: {
        id: result.movement.id,
        adjustmentType: result.movement.adjustmentType,
        changeAmount: result.movement.quantityDelta,
        previousStock: result.movement.previousStock,
        newStock: result.movement.newStock,
        reason: result.movement.reason,
        timestamp: result.movement.createdAt.toISOString(),
      },
    };
  }

  public async bulkUpdateStock(
    storeId: string,
    items: Array<{ productId: string; newQuantity: number }>,
    note?: string
  ) {
    const res = await this.repo.bulkUpdateStockAtomic({ storeId, items, note });
    if (res.kind === "MISSING_PRODUCTS") {
      throw new NotFoundError(`Products not found in store: ${res.missingIds.join(", ")}`);
    }

    return {
      updatedCount: res.updated.length,
      items: res.updated,
    };
  }

  public async getStockHistory(
    productId: string,
    storeId: string,
    query: { period: "7d" | "30d" | "90d" | "all"; page: number; limit: number }
  ) {
    let since: Date | undefined;
    const now = Date.now();
    if (query.period === "7d") since = new Date(now - 7 * 24 * 3600 * 1000);
    if (query.period === "30d") since = new Date(now - 30 * 24 * 3600 * 1000);
    if (query.period === "90d") since = new Date(now - 90 * 24 * 3600 * 1000);

    const res = await this.repo.findStockHistory({
      productId,
      storeId,
      since,
      page: query.page,
      limit: query.limit,
    });
    if (!res) throw new NotFoundError("Product not found");

    return {
      product: res.product,
      entries: res.entries.map((e) => ({
        id: e.id,
        productId: e.productId,
        changeAmount: e.quantityDelta,
        actionTitle:
          e.adjustmentType === "ADD"
            ? "Stock Added"
            : e.adjustmentType === "REDUCE"
              ? "Stock Reduced"
              : "Stock Corrected",
        reason: e.reason,
        note: e.note,
        orderId: e.orderId,
        timestamp: e.createdAt.toISOString(),
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total: res.total,
        totalPages: Math.max(1, Math.ceil(res.total / query.limit)),
      },
    };
  }

  public async updateAlertSettings(
    storeId: string,
    input: {
      productId?: string;
      lowStockAlertEnabled: boolean;
      lowStockThreshold: number;
      expiryAlertEnabled: boolean;
      notifyBeforeDays: number;
    }
  ) {
    const ok = await this.repo.updateAlertSettings({ storeId, ...input });
    if (!ok) throw new NotFoundError("Product not found");
    return { saved: true, ...input };
  }
}
