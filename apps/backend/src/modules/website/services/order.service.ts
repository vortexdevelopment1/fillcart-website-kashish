import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { WebsiteCoupon, Prisma } from "../../../database/generated/client/client.js";
import {
  OrderRepository,
  type OrderProduct,
  type OrderWithDetails,
} from "../repositories/order.repository.js";
import { CartRepository, type CartItemWithDetails } from "../repositories/cart.repository.js";
import { CouponRepository } from "../repositories/coupon.repository.js";
import { AddressRepository } from "../repositories/address.repository.js";
import type { CreateOrderInput } from "@fillcart/validations";
import { ORDER_CONFIG } from "../config/orderConfig.js";
import { ApiError } from "../utils/ApiError.js";
import { serialize, normalizeProductImageUrl } from "../utils/serialize.js";

export type CreateOrderPayload = Omit<CreateOrderInput["body"], "paymentMethod"> & {
  paymentMethod?: string;
};

export interface GetOrdersParams {
  status?: string;
  page?: number | string;
  limit?: number | string;
}

export interface OutOfStockItem {
  productId: string;
  name: string;
  requestedQuantity: number;
  availableStock: number;
}

export interface ReorderedItem {
  productId: string;
  name: string;
  quantity: number;
  price: number;
}

export interface SkippedReorderItem {
  productId?: string;
  name: string;
  reason: string;
}

export interface ReorderResult {
  orderId: string;
  orderNumber: string;
  reorderedItems: ReorderedItem[];
  skippedItems: SkippedReorderItem[];
  message: string;
}

export interface TrackOrderResult {
  orderId: string;
  orderNumber: string;
  status: string;
  placedAt: Date;
  deliveredAt: Date | null;
  cancelledAt: Date | null;
  estimatedDeliveryAt: Date | null;
  statusTimeline: Array<{
    status: string;
    note: string | null;
    createdAt: Date;
  }>;
  deliveryAddress: Prisma.JsonValue;
  rider: null;
}

export class OrderService {
  private readonly orderRepo: OrderRepository;
  private readonly cartRepo: CartRepository;
  private readonly couponRepo: CouponRepository;
  private readonly addressRepo: AddressRepository;

  constructor(prisma: PrismaClient) {
    this.orderRepo = new OrderRepository(prisma);
    this.cartRepo = new CartRepository(prisma);
    this.couponRepo = new CouponRepository(prisma);
    this.addressRepo = new AddressRepository(prisma);
  }

  formatOrderResponse(order: OrderWithDetails | null): Record<string, unknown> | null {
    if (!order) return null;
    const s = serialize(order) as Record<string, unknown>;
    const rawItems = Array.isArray(s.items) ? (s.items as Array<Record<string, unknown>>) : [];

    const items = rawItems.map((it) => {
      const productObj = it.product as Record<string, unknown> | null | undefined;
      const unitPrice = Number(it.unitPriceSnapshot ?? it.price ?? 0);
      const quantity = Number(it.quantity ?? 1);
      return {
        ...it,
        slug: it.slug || productObj?.slug || null,
        name: it.nameSnapshot || it.name || productObj?.name || "",
        image: normalizeProductImageUrl(
          it.imageSnapshot || it.image || productObj?.primaryImageUrl || ""
        ),
        price: unitPrice,
        quantity,
        lineTotal: Number(it.lineTotal ?? Math.round(unitPrice * quantity * 100) / 100),
      };
    });

    const itemStoreNames = Array.from(
      new Set(
        rawItems
          .map((it) => {
            const productObj = it.product as Record<string, unknown> | null | undefined;
            const storeObj = productObj?.store as Record<string, unknown> | null | undefined;
            return storeObj?.name as string | undefined;
          })
          .filter((name): name is string => Boolean(name))
      )
    );
    const orderStore = s.store as Record<string, unknown> | null | undefined;
    const derivedVendorName =
      (orderStore?.name as string | undefined) ||
      (s.vendorName as string | undefined) ||
      (itemStoreNames.length === 1
        ? itemStoreNames[0]
        : itemStoreNames.length > 1
        ? `${itemStoreNames[0]} + ${itemStoreNames.length - 1} more`
        : null);

    return {
      ...s,
      subtotal: Number(s.subtotal ?? 0),
      discount: Number(s.discount ?? 0),
      deliveryFee: Number(s.deliveryFee ?? 0),
      tax: Number(s.tax ?? 0),
      total: Number(s.total ?? 0),
      orderId: s.orderNumber || s.id,
      vendorName: derivedVendorName,
      items,
    };
  }

  async generateOrderNumber(): Promise<string> {
    for (let i = 0; i < 5; i++) {
      const randomSixDigit = Math.floor(100000 + Math.random() * 900000);
      const candidate = `FC-${randomSixDigit}`;
      // Verify uniqueness
      const existing = await this.orderRepo.findUserOrderByIdOrNumber(candidate, "").catch(() => null);
      if (!existing) {
        return candidate;
      }
    }
    return `FC-${Date.now().toString().slice(-6)}`;
  }

  async createOrder(
    userId: string,
    { addressId, paymentMethod = "COD", notes }: CreateOrderPayload
  ): Promise<Record<string, unknown> | null> {
    // 1. Validate payment method (COD or ONLINE)
    const normalizedMethod = (paymentMethod || "COD").trim().toUpperCase();
    if (
      normalizedMethod !== ORDER_CONFIG.PAYMENT_METHODS.COD &&
      normalizedMethod !== ORDER_CONFIG.PAYMENT_METHODS.ONLINE
    ) {
      throw new ApiError(
        400,
        `Payment method '${paymentMethod}' is not supported. Supported methods are 'COD' and 'ONLINE'.`,
        "PAYMENT_METHOD_NOT_SUPPORTED"
      );
    }

    // 2. Read user's cart
    const cart = (await this.cartRepo.getOrCreateCart(userId))!;
    const cartItems = cart.items || [];
    if (cartItems.length === 0) {
      throw new ApiError(400, "Your cart is empty. Add items before placing an order.", "CART_EMPTY");
    }

    // 3. Verify user's delivery address
    const address = await this.addressRepo.findById(addressId, userId);
    if (!address) {
      throw new ApiError(404, "Delivery address not found or does not belong to you.", "ADDRESS_NOT_FOUND");
    }

    // 4. Stock validation & product verification
    const outOfStockItems: OutOfStockItem[] = [];
    const verifiedItems: Array<{ cartItem: CartItemWithDetails; product: OrderProduct }> = [];

    for (const item of cartItems) {
      const product = await this.orderRepo.findProduct(item.productId);
      if (!product || !product.inStock || product.countInStock < item.quantity) {
        outOfStockItems.push({
          productId: item.productId,
          name: item.product?.name || product?.name || "Item",
          requestedQuantity: item.quantity,
          availableStock: product?.countInStock || 0,
        });
      } else {
        verifiedItems.push({
          cartItem: item,
          product,
        });
      }
    }

    if (outOfStockItems.length > 0) {
      const names = outOfStockItems.map((o) => o.name).join(", ");
      throw new ApiError(
        409,
        `Some items in your cart are out of stock or have insufficient quantity: ${names}`,
        "OUT_OF_STOCK"
      );
    }

    // 5. Determine storeId (cart items store: prefer CartItem.storeId then product.storeId)
    const storeIds = new Set(
      verifiedItems
        .map((v) => v.cartItem?.storeId || v.product.storeId)
        .filter((id): id is string => Boolean(id))
    );
    const storeId = storeIds.size === 1 ? Array.from(storeIds)[0] : null;

    // 6. Compute financial values
    let subtotal = 0;
    for (const v of verifiedItems) {
      const price = Number(v.product.price);
      subtotal += price * v.cartItem.quantity;
    }
    subtotal = Math.round(subtotal * 100) / 100;

    // 7. Validate coupon and calculate discount
    let discount = 0;
    let couponToRedeem: WebsiteCoupon | null = null;

    if (cart.appliedCouponCode) {
      const coupon = await this.couponRepo.findByCode(cart.appliedCouponCode);
      if (coupon && coupon.isActive) {
        const now = new Date();
        const isNotExpired = !coupon.expiresAt || new Date(coupon.expiresAt) > now;
        const isStarted = !coupon.startsAt || new Date(coupon.startsAt) <= now;
        const meetsMinOrder = subtotal >= Number(coupon.minOrderValue || 0);

        let limitReached = false;
        if (coupon.usageLimit != null) {
          const totalUses = await this.couponRepo.countTotalRedemptions(coupon.id);
          if (totalUses >= coupon.usageLimit) limitReached = true;
        }
        if (coupon.perUserLimit != null) {
          const userUses = await this.couponRepo.countUserRedemptions(coupon.id, userId);
          if (userUses >= coupon.perUserLimit) limitReached = true;
        }

        if (isNotExpired && isStarted && meetsMinOrder && !limitReached) {
          if (coupon.discountType === "PERCENT") {
            const rawDiscount = Math.round(subtotal * (Number(coupon.discountValue) / 100) * 100) / 100;
            discount = coupon.maxDiscount
              ? Math.min(rawDiscount, Number(coupon.maxDiscount))
              : rawDiscount;
          } else {
            discount = Math.min(subtotal, Number(coupon.discountValue));
          }
          discount = Math.round(discount * 100) / 100;
          couponToRedeem = coupon;
        }
      }
    }

    const deliveryFee =
      subtotal >= ORDER_CONFIG.FREE_DELIVERY_ABOVE ? 0 : ORDER_CONFIG.DELIVERY_FEE;
    const tax = ORDER_CONFIG.TAX;
    const total = Math.max(0, Math.round((subtotal - discount + deliveryFee + tax) * 100) / 100);

    // 8. Snapshot address
    const addressSnapshot: Prisma.InputJsonObject = {
      id: address.id,
      label: address.label || "Home",
      fullName: address.fullName,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2 || null,
      landmark: address.landmark || null,
      city: address.city,
      state: address.state,
      pincode: address.pincode,
    };

    const orderNumber = await this.generateOrderNumber();
    const placedAt = new Date();
    const estimatedDeliveryAt = new Date(
      placedAt.getTime() + ORDER_CONFIG.ESTIMATED_DELIVERY_MINUTES * 60 * 1000
    );

    // 9. Prepare order items snapshot
    const itemsData: Prisma.WebsiteOrderItemCreateWithoutOrderInput[] = verifiedItems.map(
      ({ cartItem, product }) => {
        const unitPrice = Number(product.price);
        const lineTotal = Math.round(unitPrice * cartItem.quantity * 100) / 100;
        return {
          product: { connect: { id: product.id } },
          nameSnapshot: product.name,
          imageSnapshot: product.primaryImageUrl || null,
          unitPriceSnapshot: unitPrice,
          mrpSnapshot: product.mrp ? Number(product.mrp) : null,
          unit: product.unit || "1 unit",
          quantity: cartItem.quantity,
          lineTotal,
        };
      }
    );

    const isOnline = normalizedMethod === ORDER_CONFIG.PAYMENT_METHODS.ONLINE;
    const initialStatus = isOnline
      ? ORDER_CONFIG.STATUSES.PAYMENT_PENDING
      : ORDER_CONFIG.STATUSES.PLACED;
    const paymentStatus = ORDER_CONFIG.PAYMENT_STATUSES.PENDING;
    const paymentExpiresAt = isOnline
      ? new Date(placedAt.getTime() + ORDER_CONFIG.PAYMENT_EXPIRY_MINUTES * 60 * 1000)
      : null;

    const orderData: Prisma.WebsiteOrderUncheckedCreateInput = {
      orderNumber,
      userId,
      storeId,
      status: initialStatus,
      paymentMethod: normalizedMethod,
      paymentStatus,
      subtotal,
      discount,
      deliveryFee,
      tax,
      total,
      couponCode: couponToRedeem?.code || null,
      addressSnapshot,
      notes: notes || null,
      placedAt,
      estimatedDeliveryAt,
      paymentExpiresAt,
    };

    const eventData: Prisma.WebsiteOrderStatusEventCreateWithoutOrderInput = {
      status: initialStatus,
      note: isOnline
        ? "Order initiated. Awaiting online payment confirmation."
        : "Order placed successfully via Cash on Delivery",
    };

    const redemptionData = couponToRedeem
      ? { couponId: couponToRedeem.id, userId }
      : null;

    // 10. Execute transaction: create order, decrement stocks, clear cart
    const createdOrder = await this.orderRepo.executeTransaction(async (tx) => {
      const order = await this.orderRepo.createOrder(
        { orderData, itemsData, eventData, redemptionData },
        tx
      );

      // Decrement product inventory
      for (const v of verifiedItems) {
        await this.orderRepo.decrementProductStock(v.product.id, v.cartItem.quantity, tx);
      }

      // Clear user cart and reset applied coupon
      await this.cartRepo.clearCart(cart.id);
      await this.cartRepo.updateAppliedCoupon(cart.id, null, tx);

      return order;
    });

    return this.formatOrderResponse(createdOrder);
  }

  async checkAndHandleLazyExpiry(
    order: OrderWithDetails,
    tx: Prisma.TransactionClient | null = null
  ): Promise<OrderWithDetails> {
    if (
      order &&
      order.status === ORDER_CONFIG.STATUSES.PAYMENT_PENDING &&
      order.paymentExpiresAt &&
      new Date() > new Date(order.paymentExpiresAt)
    ) {
      const cancelReason = "PAYMENT_TIMEOUT";
      const cancelledAt = new Date();
      return this.orderRepo.executeTransaction(async (innerTx) => {
        const client = tx || innerTx;
        const updated = await this.orderRepo.updateOrderStatus(
          order.id,
          {
            status: ORDER_CONFIG.STATUSES.CANCELLED,
            cancelReason,
            cancelledAt,
            note: "Payment session timed out (15 minutes). Order cancelled automatically.",
          },
          client
        );

        // Restore stock
        const items = order.items || [];
        for (const item of items) {
          if (item.productId) {
            await this.orderRepo.incrementProductStock(item.productId, item.quantity, client);
          }
        }

        // Revert coupon redemption if any
        await this.couponRepo.deleteRedemptionByOrderId(order.id, client);

        return updated;
      });
    }
    return order;
  }

  async getOrders(
    userId: string,
    { status, page = 1, limit = 10 }: GetOrdersParams
  ): Promise<{
    orders: Array<Record<string, unknown> | null>;
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(String(limit), 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const { orders, total } = await this.orderRepo.findUserOrders(userId, {
      status,
      skip,
      take: limitNum,
    });

    const refreshedOrders = await Promise.all(
      orders.map((o) => this.checkAndHandleLazyExpiry(o))
    );

    return {
      orders: refreshedOrders.map((o) => this.formatOrderResponse(o)),
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  }

  async getOrderById(
    userId: string,
    orderIdOrNumber: string
  ): Promise<Record<string, unknown> | null> {
    let order = await this.orderRepo.findUserOrderByIdOrNumber(orderIdOrNumber, userId);
    if (!order) {
      throw new ApiError(404, "Order not found", "NOT_FOUND");
    }
    order = await this.checkAndHandleLazyExpiry(order);
    return this.formatOrderResponse(order);
  }

  async cancelOrder(
    userId: string,
    orderIdOrNumber: string,
    reason?: string
  ): Promise<Record<string, unknown> | null> {
    let order = await this.orderRepo.findUserOrderByIdOrNumber(orderIdOrNumber, userId);
    if (!order) {
      throw new ApiError(404, "Order not found", "NOT_FOUND");
    }

    order = await this.checkAndHandleLazyExpiry(order);

    if (
      order.status !== ORDER_CONFIG.STATUSES.PLACED &&
      order.status !== ORDER_CONFIG.STATUSES.CONFIRMED &&
      order.status !== ORDER_CONFIG.STATUSES.PAYMENT_PENDING
    ) {
      throw new ApiError(
        409,
        `Order cannot be cancelled in its current status (${order.status}). Cancellation is only permitted when order is PLACED, CONFIRMED, or PAYMENT_PENDING.`,
        "ORDER_NOT_CANCELLABLE"
      );
    }

    const cancelReason = reason || "Cancelled by customer";
    const cancelledAt = new Date();

    const updatedOrder = await this.orderRepo.executeTransaction(async (tx) => {
      const updated = await this.orderRepo.updateOrderStatus(
        order.id,
        {
          status: ORDER_CONFIG.STATUSES.CANCELLED,
          cancelReason,
          cancelledAt,
          note: `Order cancelled by customer. Reason: ${cancelReason}`,
        },
        tx
      );

      // Restore inventory stock for all order items
      const items = order.items || [];
      for (const item of items) {
        if (item.productId) {
          await this.orderRepo.incrementProductStock(item.productId, item.quantity, tx);
        }
      }

      // Restore coupon redemption if one was used
      await this.couponRepo.deleteRedemptionByOrderId(order.id, tx);

      return updated;
    });

    return this.formatOrderResponse(updatedOrder);
  }

  async confirmOnlinePaymentSuccess(
    orderId: string,
    { method, providerRef }: { method: string; providerRef: string | null },
    tx: Prisma.TransactionClient | null = null
  ): Promise<OrderWithDetails> {
    return this.orderRepo.executeTransaction(async (innerTx) => {
      const client = tx || innerTx;
      const updated = await this.orderRepo.updateOrderStatus(
        orderId,
        {
          status: ORDER_CONFIG.STATUSES.PLACED,
          note: `Payment received via ${method} (${providerRef})`,
        },
        client
      );

      // Set paymentStatus = PAID in order
      if (client.websiteOrder) {
        await client.websiteOrder.update({
          where: { id: orderId },
          data: { paymentStatus: ORDER_CONFIG.PAYMENT_STATUSES.PAID },
        });
      }

      return updated;
    });
  }

  async failOnlinePaymentMaxAttempts(
    order: OrderWithDetails,
    tx: Prisma.TransactionClient | null = null
  ): Promise<OrderWithDetails> {
    const cancelReason = "MAX_PAYMENT_ATTEMPTS_EXCEEDED";
    const cancelledAt = new Date();

    return this.orderRepo.executeTransaction(async (innerTx) => {
      const client = tx || innerTx;
      const updated = await this.orderRepo.updateOrderStatus(
        order.id,
        {
          status: ORDER_CONFIG.STATUSES.CANCELLED,
          cancelReason,
          cancelledAt,
          note: "Maximum payment attempts (3) exceeded. Order cancelled and inventory restored.",
        },
        client
      );

      // Restore inventory
      const items = order.items || [];
      for (const item of items) {
        if (item.productId) {
          await this.orderRepo.incrementProductStock(item.productId, item.quantity, client);
        }
      }

      // Revert coupon redemption if any
      await this.couponRepo.deleteRedemptionByOrderId(order.id, client);

      return updated;
    });
  }

  async reorder(userId: string, orderIdOrNumber: string): Promise<ReorderResult> {
    const order = await this.orderRepo.findUserOrderByIdOrNumber(orderIdOrNumber, userId);
    if (!order) {
      throw new ApiError(404, "Order not found", "NOT_FOUND");
    }

    const cart = (await this.cartRepo.getOrCreateCart(userId))!;
    const items = order.items || [];
    const reorderedItems: ReorderedItem[] = [];
    const skippedItems: SkippedReorderItem[] = [];

    for (const item of items) {
      if (!item.productId) {
        skippedItems.push({
          name: item.nameSnapshot,
          reason: "Product no longer available in catalog",
        });
        continue;
      }

      const product = await this.orderRepo.findProduct(item.productId);
      if (!product || !product.isActive) {
        skippedItems.push({
          productId: item.productId,
          name: item.nameSnapshot,
          reason: "Product is no longer available",
        });
      } else if (!product.inStock || product.countInStock <= 0) {
        skippedItems.push({
          productId: item.productId,
          name: item.nameSnapshot,
          reason: "Product is currently out of stock",
        });
      } else {
        const qtyToAdd = Math.min(item.quantity, product.countInStock, 20);
        await this.cartRepo.addItem(cart.id, product.id, qtyToAdd);
        reorderedItems.push({
          productId: product.id,
          name: product.name,
          quantity: qtyToAdd,
          price: Number(product.price),
        });
      }
    }

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      reorderedItems,
      skippedItems,
      message:
        reorderedItems.length > 0
          ? `${reorderedItems.length} item(s) re-added to your cart.`
          : "None of the items from this order are currently available.",
    };
  }

  async trackOrder(userId: string, orderIdOrNumber: string): Promise<TrackOrderResult> {
    const order = await this.orderRepo.findUserOrderByIdOrNumber(orderIdOrNumber, userId);
    if (!order) {
      throw new ApiError(404, "Order not found", "NOT_FOUND");
    }

    const statusTimeline = (order.statusEvents || []).map((ev) => ({
      status: ev.status,
      note: ev.note,
      createdAt: ev.createdAt,
    }));

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      placedAt: order.placedAt,
      deliveredAt: order.deliveredAt || null,
      cancelledAt: order.cancelledAt || null,
      estimatedDeliveryAt: order.estimatedDeliveryAt || null,
      statusTimeline,
      deliveryAddress: order.addressSnapshot,
      rider: null, // As specified: live GPS/rider data omitted (null/absent)
    };
  }
}
