import crypto from "node:crypto";
import type {
  PrismaClient,
  VendorOrderStatus,
  OrderPaymentMethod,
  Prisma,
} from "../../../database/generated/client/client.js";

export interface ListOrdersFilter {
  storeId: string;
  status?: VendorOrderStatus;
  search?: string;
  sortBy: "newest" | "oldest" | "highest_value";
  categories?: string[];
  payment?: OrderPaymentMethod;
  page: number;
  limit: number;
}

export class VendorOrdersRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async findOrders(filter: ListOrdersFilter) {
    const where: Prisma.VendorOrderWhereInput = {
      storeId: filter.storeId,
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.payment ? { paymentMethod: filter.payment } : {}),
      ...(filter.categories && filter.categories.length > 0
        ? { category: { in: filter.categories } }
        : {}),
      ...(filter.search
        ? {
            OR: [
              { orderCode: { contains: filter.search, mode: "insensitive" } },
              { customerName: { contains: filter.search, mode: "insensitive" } },
              {
                items: {
                  some: { productName: { contains: filter.search, mode: "insensitive" } },
                },
              },
            ],
          }
        : {}),
    };

    const orderBy: Prisma.VendorOrderOrderByWithRelationInput =
      filter.sortBy === "oldest"
        ? { createdAt: "asc" }
        : filter.sortBy === "highest_value"
          ? { totalAmount: "desc" }
          : { createdAt: "desc" };

    const skip = (filter.page - 1) * filter.limit;

    const [orders, total, tabGroups] = await Promise.all([
      this.prisma.vendorOrder.findMany({
        where,
        orderBy,
        skip,
        take: filter.limit,
        include: {
          items: {
            orderBy: { productName: "asc" },
          },
        },
      }),
      this.prisma.vendorOrder.count({ where }),
      this.prisma.vendorOrder.groupBy({
        by: ["status"],
        where: { storeId: filter.storeId },
        _count: { _all: true },
      }),
    ]);

    return { orders, total, tabGroups };
  }

  public async findOrderByIdForStore(orderId: string, storeId: string) {
    return this.prisma.vendorOrder.findFirst({
      where: { id: orderId, storeId },
      include: {
        items: { orderBy: { productName: "asc" } },
        store: {
          select: {
            id: true,
            vendorId: true,
            storeName: true,
            shopAddress: true,
            city: true,
            pinCode: true,
          },
        },
      },
    });
  }

  public async acceptOrderAtomic(params: {
    orderId: string;
    storeId: string;
    prepTimeMinutes: number;
    acceptedAt: Date;
    readyBy: Date;
  }): Promise<"ACCEPTED" | "NOT_FOUND" | "CONFLICT"> {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.vendorOrder.updateMany({
        where: {
          id: params.orderId,
          storeId: params.storeId,
          status: "NEW_ORDER",
        },
        data: {
          status: "PREPARING",
          prepTimeMinutes: params.prepTimeMinutes,
          acceptedAt: params.acceptedAt,
          readyBy: params.readyBy,
        },
      });

      if (updated.count === 0) {
        const exists = await tx.vendorOrder.findFirst({
          where: { id: params.orderId, storeId: params.storeId },
          select: { id: true },
        });
        return exists ? "CONFLICT" : "NOT_FOUND";
      }

      // Decrement product stocks atomically for linked items
      const orderItems = await tx.vendorOrderItem.findMany({
        where: { orderId: params.orderId, productId: { not: null } },
        select: { productId: true, quantity: true },
      });

      for (const item of orderItems) {
        if (!item.productId) continue;
        const product = await tx.product.findFirst({
          where: { id: item.productId, storeId: params.storeId, deletedAt: null },
          select: { id: true, currentStock: true },
        });
        if (!product) continue;

        const deductQty = Math.min(product.currentStock, item.quantity);
        if (deductQty > 0) {
          const decResult = await tx.product.updateMany({
            where: {
              id: product.id,
              storeId: params.storeId,
              currentStock: { gte: deductQty },
            },
            data: { currentStock: { decrement: deductQty } },
          });
          if (decResult.count > 0) {
            await tx.stockMovement.create({
              data: {
                id: crypto.randomUUID(),
                productId: product.id,
                storeId: params.storeId,
                adjustmentType: "REDUCE",
                quantityDelta: -deductQty,
                previousStock: product.currentStock,
                newStock: product.currentStock - deductQty,
                reason: "Order accepted",
                orderId: params.orderId,
              },
            });
          }
        }
      }

      return "ACCEPTED";
    });
  }

  public async rejectOrderAtomic(params: {
    orderId: string;
    storeId: string;
    reason: string;
    note?: string;
  }): Promise<"REJECTED" | "NOT_FOUND" | "CONFLICT"> {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.vendorOrder.updateMany({
        where: {
          id: params.orderId,
          storeId: params.storeId,
          status: "NEW_ORDER",
        },
        data: {
          status: "CANCELLED",
          cancelledAt: new Date(),
          cancellationReason: params.note
            ? `${params.reason} (${params.note})`
            : params.reason,
          cancellationStage: "STORE_REJECTED",
        },
      });

      if (updated.count > 0) return "REJECTED";
      const exists = await tx.vendorOrder.findFirst({
        where: { id: params.orderId, storeId: params.storeId },
        select: { id: true },
      });
      return exists ? "CONFLICT" : "NOT_FOUND";
    });
  }

  public async updatePackingState(params: {
    orderId: string;
    storeId: string;
    itemId?: string;
    isPacked?: boolean;
    selectAll?: boolean;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.vendorOrder.findFirst({
        where: { id: params.orderId, storeId: params.storeId },
        select: { id: true, status: true },
      });

      if (!order) return { kind: "NOT_FOUND" as const };
      if (order.status !== "PREPARING") return { kind: "CONFLICT" as const };

      if (params.selectAll !== undefined) {
        await tx.vendorOrderItem.updateMany({
          where: { orderId: params.orderId },
          data: { isPacked: params.selectAll },
        });
      } else if (params.itemId !== undefined && params.isPacked !== undefined) {
        const res = await tx.vendorOrderItem.updateMany({
          where: { id: params.itemId, orderId: params.orderId },
          data: { isPacked: params.isPacked },
        });
        if (res.count === 0) return { kind: "ITEM_NOT_FOUND" as const };
      }

      const items = await tx.vendorOrderItem.findMany({
        where: { orderId: params.orderId },
        orderBy: { productName: "asc" },
      });
      return { kind: "OK" as const, items };
    });
  }

  public async markOrderReadyAtomic(params: {
    orderId: string;
    storeId: string;
    otpHash: string;
  }): Promise<"READY" | "NOT_FOUND" | "CONFLICT" | "UNPACKED_ITEMS"> {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.vendorOrder.findFirst({
        where: { id: params.orderId, storeId: params.storeId },
        include: { items: { select: { isPacked: true } } },
      });

      if (!order) return "NOT_FOUND";
      if (order.status !== "PREPARING") return "CONFLICT";

      const hasUnpacked = order.items.some((i) => !i.isPacked);
      if (hasUnpacked) return "UNPACKED_ITEMS";

      const updated = await tx.vendorOrder.updateMany({
        where: {
          id: params.orderId,
          storeId: params.storeId,
          status: "PREPARING",
        },
        data: {
          status: "READY_FOR_PICKUP",
          readyAt: new Date(),
          handoverOtpHash: order.handoverOtpHash ?? params.otpHash,
        },
      });

      return updated.count > 0 ? "READY" : "CONFLICT";
    });
  }

  public async handoverOrderAtomic(params: {
    orderId: string;
    storeId: string;
    vendorId: string;
    verifyHash: (expectedHash: string) => boolean;
  }): Promise<
    | { kind: "COMPLETED"; earnedAmount: number; completedAt: Date }
    | { kind: "NOT_FOUND" | "CONFLICT" | "INVALID_OTP" }
  > {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.vendorOrder.findFirst({
        where: { id: params.orderId, storeId: params.storeId },
      });

      if (!order) return { kind: "NOT_FOUND" };
      if (order.status !== "READY_FOR_PICKUP") return { kind: "CONFLICT" };
      if (!order.handoverOtpHash || !params.verifyHash(order.handoverOtpHash)) {
        return { kind: "INVALID_OTP" };
      }

      const completedAt = new Date();
      const updated = await tx.vendorOrder.updateMany({
        where: {
          id: params.orderId,
          storeId: params.storeId,
          status: "READY_FOR_PICKUP",
        },
        data: {
          status: "COMPLETED",
          completedAt,
          handoverOtpHash: null, // consume OTP
        },
      });

      if (updated.count === 0) return { kind: "CONFLICT" };

      const earnedAmount = Number(order.earnedAmount);
      await tx.vendorEarningTransaction.create({
        data: {
          id: crypto.randomUUID(),
          vendorId: params.vendorId,
          orderId: order.id,
          title: `Order #${order.orderCode}`,
          type: "EARNINGS",
          paymentMethod: order.paymentMethod,
          grossAmount: order.itemTotal,
          commissionAmount: order.platformCommission,
          gstOnCommission: order.gstOnCommission,
          netAmount: order.earnedAmount,
          isPositive: true,
          isSettled: false,
        },
      });

      return { kind: "COMPLETED", earnedAmount, completedAt };
    });
  }

  public async createSupportIssue(params: {
    vendorId: string;
    storeId: string;
    orderId?: string;
    issueType: string;
    description: string;
  }) {
    if (params.orderId) {
      const order = await this.prisma.vendorOrder.findFirst({
        where: { id: params.orderId, storeId: params.storeId },
        select: { id: true },
      });
      if (!order) return null;
    }

    return this.prisma.supportIssue.create({
      data: {
        id: crypto.randomUUID(),
        vendorId: params.vendorId,
        orderId: params.orderId ?? null,
        issueType: params.issueType,
        description: params.description,
        status: "OPEN",
      },
    });
  }
}
