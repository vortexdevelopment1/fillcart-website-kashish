import crypto from "node:crypto";
import type { VendorOrderStatus } from "../../../database/generated/client/client.js";
import type { VendorOrderEventBus } from "../../../infrastructure/messaging/vendor-events.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../../../errors/app-error.js";
import { ERROR_CODES } from "../../../constants/error-codes.js";
import { VendorOrdersRepository } from "../repositories/vendor-orders.repository.js";

const STATUS_QUERY_MAP: Record<string, VendorOrderStatus | undefined> = {
  all: undefined,
  newOrder: "NEW_ORDER",
  preparing: "PREPARING",
  riderAtStore: "READY_FOR_PICKUP",
  completed: "COMPLETED",
  cancelled: "CANCELLED",
};

export class VendorOrdersService {
  constructor(
    private readonly repo: VendorOrdersRepository,
    private readonly eventBus: VendorOrderEventBus,
    private readonly otpSecret: string
  ) {}

  private hashHandoverOtp(orderId: string, otp: string): string {
    return crypto
      .createHmac("sha256", this.otpSecret)
      .update(`handover:${orderId}:${otp}`)
      .digest("hex");
  }

  private constantTimeEqualHex(a: string, b: string): boolean {
    const bufA = Buffer.from(a, "hex");
    const bufB = Buffer.from(b, "hex");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }

  public async listOrders(
    storeId: string,
    query: {
      status: string;
      q?: string;
      sortBy: "newest" | "oldest" | "highest_value";
      categories?: string[];
      payment?: "PAID_ONLINE" | "PAY_ON_DELIVERY";
      page: number;
      limit: number;
    }
  ) {
    const mappedStatus = STATUS_QUERY_MAP[query.status];
    const { orders, total, tabGroups } = await this.repo.findOrders({
      storeId,
      status: mappedStatus,
      search: query.q,
      sortBy: query.sortBy,
      categories: query.categories,
      payment: query.payment,
      page: query.page,
      limit: query.limit,
    });

    const counts: Record<string, number> = {
      all: 0,
      newOrder: 0,
      preparing: 0,
      riderAtStore: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const g of tabGroups) {
      counts.all = (counts.all ?? 0) + g._count._all;
      if (g.status === "NEW_ORDER") counts.newOrder = g._count._all;
      if (g.status === "PREPARING") counts.preparing = g._count._all;
      if (g.status === "READY_FOR_PICKUP") counts.riderAtStore = g._count._all;
      if (g.status === "COMPLETED") counts.completed = g._count._all;
      if (g.status === "CANCELLED") counts.cancelled = g._count._all;
    }

    const nowMs = Date.now();
    return {
      orders: orders.map((o) => {
        const packedCount = o.items.filter((i) => i.isPacked).length;
        const summaryItems = o.items.map((i) => `${i.productName} ${i.unit}`).join(", ");
        const timeLeftSeconds =
          o.status === "NEW_ORDER" && o.acceptDeadlineAt
            ? Math.max(0, Math.ceil((o.acceptDeadlineAt.getTime() - nowMs) / 1000))
            : null;

        return {
          id: o.id,
          orderCode: o.orderCode,
          customerName: o.customerName,
          itemCount: o.items.length,
          summaryItems,
          totalAmount: Number(o.totalAmount),
          paymentMethod: o.paymentMethod,
          category: o.category,
          status: o.status,
          timeLeftSeconds,
          packedCount,
          totalPacked: o.items.length,
          readyBy: o.readyBy?.toISOString() ?? null,
          riderName: o.riderName,
          riderArrived: o.riderArrivedAt !== null,
          orderDateTime: o.createdAt.toISOString(),
          cancellationReason: o.cancellationReason,
          cancellationStage: o.cancellationStage,
          cancelledAt: o.cancelledAt?.toISOString() ?? null,
          commissionAmount: Number(o.platformCommission),
          earnedAmount: Number(o.earnedAmount),
        };
      }),
      tabCounts: counts,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  public async getOrderDetails(orderId: string, storeId: string) {
    const order = await this.repo.findOrderByIdForStore(orderId, storeId);
    if (!order) {
      throw new NotFoundError("Order not found");
    }

    const timeRemainingSeconds =
      order.status === "NEW_ORDER" && order.acceptDeadlineAt
        ? Math.max(0, Math.ceil((order.acceptDeadlineAt.getTime() - Date.now()) / 1000))
        : null;

    return {
      id: order.id,
      orderCode: order.orderCode,
      status: order.status,
      customerName: order.customerName,
      customerNote: order.customerNote,
      category: order.category,
      paymentMethod: order.paymentMethod,
      timeRemainingSeconds,
      prepTimeMinutes: order.prepTimeMinutes,
      readyBy: order.readyBy?.toISOString() ?? null,
      items: order.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        name: item.productName,
        unit: item.unit,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        totalPrice: Number(item.totalPrice),
        isPacked: item.isPacked,
      })),
      bill: {
        itemTotal: Number(order.itemTotal),
        packingCharge: Number(order.packingCharge),
        taxesGst: Number(order.taxesGst),
        totalAmount: Number(order.totalAmount),
        platformCommission: Number(order.platformCommission),
        commissionRate: Number(order.commissionRate),
        gstOnCommission: Number(order.gstOnCommission),
        totalEarnings: Number(order.earnedAmount),
      },
      rider: order.riderName
        ? {
            name: order.riderName,
            phone: order.riderPhone,
            rating: order.riderRating ? Number(order.riderRating) : null,
            deliveries: order.riderDeliveries,
            vehicle: order.riderVehicle,
            plate: order.riderPlate,
            arrivedAt: order.riderArrivedAt?.toISOString() ?? null,
          }
        : null,
      cancellation:
        order.status === "CANCELLED"
          ? {
              reason: order.cancellationReason,
              stage: order.cancellationStage,
              cancelledAt: order.cancelledAt?.toISOString() ?? null,
            }
          : null,
      createdAt: order.createdAt.toISOString(),
      completedAt: order.completedAt?.toISOString() ?? null,
    };
  }

  public async acceptOrder(orderId: string, storeId: string, prepTimeMinutes: number) {
    const acceptedAt = new Date();
    const readyBy = new Date(acceptedAt.getTime() + prepTimeMinutes * 60_000);

    const outcome = await this.repo.acceptOrderAtomic({
      orderId,
      storeId,
      prepTimeMinutes,
      acceptedAt,
      readyBy,
    });

    if (outcome === "NOT_FOUND") throw new NotFoundError("Order not found");
    if (outcome === "CONFLICT") {
      throw new ConflictError("Order is no longer in NEW_ORDER status and cannot be accepted");
    }

    this.eventBus.publish({
      id: crypto.randomUUID(),
      type: "order.updated",
      storeId,
      timestamp: new Date().toISOString(),
      data: {
        orderId,
        status: "PREPARING",
        prepTimeMinutes,
        readyBy: readyBy.toISOString(),
      },
    });

    return {
      orderId,
      status: "PREPARING",
      prepTimeMinutes,
      readyBy: readyBy.toISOString(),
    };
  }

  public async rejectOrder(orderId: string, storeId: string, reason: string, note?: string) {
    const outcome = await this.repo.rejectOrderAtomic({ orderId, storeId, reason, note });
    if (outcome === "NOT_FOUND") throw new NotFoundError("Order not found");
    if (outcome === "CONFLICT") {
      throw new ConflictError("Order cannot be rejected in its current stage");
    }

    this.eventBus.publish({
      id: crypto.randomUUID(),
      type: "order.cancelled",
      storeId,
      timestamp: new Date().toISOString(),
      data: { orderId, status: "CANCELLED", reason },
    });

    return {
      orderId,
      status: "CANCELLED",
      reason: note ? `${reason} (${note})` : reason,
    };
  }

  public async updatePacking(
    orderId: string,
    storeId: string,
    input: { itemId?: string; isPacked?: boolean; selectAll?: boolean }
  ) {
    const result = await this.repo.updatePackingState({ orderId, storeId, ...input });

    if (result.kind === "NOT_FOUND") throw new NotFoundError("Order not found");
    if (result.kind === "ITEM_NOT_FOUND") throw new NotFoundError("Order item not found");
    if (result.kind === "CONFLICT") {
      throw new ConflictError("Packing can only be updated while order is PREPARING");
    }

    const packedCount = result.items.filter((i) => i.isPacked).length;
    return {
      orderId,
      packedCount,
      totalItems: result.items.length,
      allPacked: packedCount === result.items.length,
      items: result.items.map((i) => ({
        id: i.id,
        name: i.productName,
        isPacked: i.isPacked,
      })),
    };
  }

  public async markReadyForPickup(orderId: string, storeId: string) {
    // Generate 4-digit handover OTP if not already generated by dispatch service
    const generatedOtp = crypto.randomInt(0, 10000).toString().padStart(4, "0");
    const otpHash = this.hashHandoverOtp(orderId, generatedOtp);

    const outcome = await this.repo.markOrderReadyAtomic({ orderId, storeId, otpHash });

    if (outcome === "NOT_FOUND") throw new NotFoundError("Order not found");
    if (outcome === "CONFLICT") {
      throw new ConflictError("Order must be in PREPARING status to mark ready for pickup");
    }
    if (outcome === "UNPACKED_ITEMS") {
      throw new BadRequestError("All order items must be packed before marking ready for pickup");
    }

    this.eventBus.publish({
      id: crypto.randomUUID(),
      type: "order.updated",
      storeId,
      timestamp: new Date().toISOString(),
      data: { orderId, status: "READY_FOR_PICKUP" },
    });

    return {
      orderId,
      status: "READY_FOR_PICKUP",
    };
  }

  public async handoverOrder(orderId: string, storeId: string, vendorId: string, otp: string) {
    const candidateHash = this.hashHandoverOtp(orderId, otp);
    const result = await this.repo.handoverOrderAtomic({
      orderId,
      storeId,
      vendorId,
      verifyHash: (expected) => this.constantTimeEqualHex(expected, candidateHash),
    });

    if (result.kind === "NOT_FOUND") throw new NotFoundError("Order not found");
    if (result.kind === "CONFLICT") {
      throw new ConflictError("Order must be in READY_FOR_PICKUP status for handover");
    }
    if (result.kind !== "COMPLETED") {
      throw new BadRequestError("Invalid rider handover OTP", ERROR_CODES.OTP_INVALID);
    }

    this.eventBus.publish({
      id: crypto.randomUUID(),
      type: "order.updated",
      storeId,
      timestamp: new Date().toISOString(),
      data: {
        orderId,
        status: "COMPLETED",
        earnedAmount: result.earnedAmount,
      },
    });

    return {
      orderId,
      status: "COMPLETED",
      earnedAmount: result.earnedAmount,
      completedAt: result.completedAt.toISOString(),
      todaySalesUpdated: true,
    };
  }

  public async getOrderInvoice(orderId: string, storeId: string) {
    const order = await this.repo.findOrderByIdForStore(orderId, storeId);
    if (!order) throw new NotFoundError("Order not found");

    return {
      invoiceNumber: `INV-${order.orderCode}`,
      issuedAt: (order.completedAt ?? order.createdAt).toISOString(),
      store: {
        name: order.store.storeName,
        address: order.store.shopAddress,
        city: order.store.city,
        pinCode: order.store.pinCode,
      },
      orderCode: order.orderCode,
      customerName: order.customerName,
      paymentMethod: order.paymentMethod,
      items: order.items.map((item) => ({
        name: item.productName,
        unit: item.unit,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        totalPrice: Number(item.totalPrice),
      })),
      totals: {
        itemTotal: Number(order.itemTotal),
        packingCharge: Number(order.packingCharge),
        taxesGst: Number(order.taxesGst),
        totalAmount: Number(order.totalAmount),
        platformCommission: Number(order.platformCommission),
        gstOnCommission: Number(order.gstOnCommission),
        netVendorEarnings: Number(order.earnedAmount),
      },
    };
  }

  public async reportIssue(
    vendorId: string,
    storeId: string,
    input: { orderId?: string; issueType: string; description: string }
  ) {
    const issue = await this.repo.createSupportIssue({
      vendorId,
      storeId,
      ...input,
    });

    if (!issue) throw new NotFoundError("Referenced order not found");

    return {
      issueId: issue.id,
      orderId: issue.orderId,
      issueType: issue.issueType,
      status: issue.status,
      createdAt: issue.createdAt.toISOString(),
    };
  }
}
