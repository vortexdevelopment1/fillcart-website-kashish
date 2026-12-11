import type { PrismaClient } from "../../../database/generated/client/client.js";

export class CustomerOrdersRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async ensureCustomerProfileId(userId: string): Promise<string> {
    const profile = await this.prisma.customerProfile.upsert({
      where: { userId },
      create: { userId, settings: { create: {} } },
      update: {},
      select: { id: true },
    });
    return profile.id;
  }

  async createOrderFromCart(
    customerId: string,
    input: { addressId?: string; paymentMethod?: string }
  ) {
    return this.prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({
        where: { customerId },
        include: { items: true },
      });

      const items = cart?.items ?? [];
      const itemTotal = items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
      const deliveryFee = items.length > 0 ? 3 : 0;
      const discount = cart?.couponCode ? Math.min(40, itemTotal) : 0;
      const grandTotal = Math.max(0, itemTotal - discount) + deliveryFee;

      const order = await tx.order.create({
        data: {
          customerId,
          addressId: input.addressId ?? null,
          paymentMethod: input.paymentMethod ?? "UPI",
          itemTotal,
          deliveryFee,
          discount,
          grandTotal,
          couponCode: cart?.couponCode ?? null,
          deliverySlot: cart?.deliverySlot ?? null,
          items: {
            create: items.map((i) => ({
              productId: i.productId,
              variantId: i.variantId,
              name: "Product",
              quantity: i.quantity,
              unitPrice: i.unitPrice,
            })),
          },
        },
        include: { items: true },
      });

      if (cart) {
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        await tx.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
      }

      return order;
    });
  }

  async listOrders(customerId: string) {
    return this.prisma.order.findMany({
      where: { customerId },
      include: { items: true },
      orderBy: { createdAt: "desc" },
    });
  }

  async getOrderById(orderId: string, customerId: string) {
    return this.prisma.order.findFirst({
      where: { id: orderId, customerId },
      include: { items: true, payments: true, refunds: true, reviews: true },
    });
  }

  async cancelOrder(orderId: string) {
    return this.prisma.order.update({
      where: { id: orderId },
      data: { status: "CANCELLED" },
    });
  }

  async createRefund(orderId: string, amount: number, reason: string) {
    return this.prisma.refund.create({
      data: { orderId, amount, reason },
    });
  }

  async createReview(orderId: string, customerId: string, rating: number, comment?: string) {
    return this.prisma.review.create({
      data: { orderId, customerId, rating, comment: comment ?? null },
    });
  }

  async initiatePayment(orderId: string, method: string, amount: number) {
    return this.prisma.payment.create({
      data: { orderId, method, amount, status: "INITIATED" },
    });
  }

  async verifyPayment(paymentId: string, status: string, gatewayRef?: string) {
    return this.prisma.payment.update({
      where: { id: paymentId },
      data: { status, gatewayRef: gatewayRef ?? null },
    });
  }

  async createSubscription(
    customerId: string,
    input: {
      productId: string;
      variantId?: string | null;
      quantity?: number;
      weekdays: string[];
      paymentMethod?: string;
    }
  ) {
    return this.prisma.subscription.create({
      data: {
        customerId,
        productId: input.productId,
        variantId: input.variantId ?? null,
        quantity: input.quantity ?? 1,
        weekdays: input.weekdays,
        paymentMethod: input.paymentMethod ?? "UPI",
      },
    });
  }

  async listSubscriptions(customerId: string) {
    return this.prisma.subscription.findMany({
      where: { customerId },
      orderBy: { createdAt: "desc" },
    });
  }

  async getSubscriptionById(subscriptionId: string, customerId: string) {
    return this.prisma.subscription.findFirst({
      where: { id: subscriptionId, customerId },
    });
  }

  async updateSubscription(
    subscriptionId: string,
    data: { status?: string; weekdays?: string[]; quantity?: number }
  ) {
    return this.prisma.subscription.update({
      where: { id: subscriptionId },
      data,
    });
  }

  async listNotifications(customerId: string) {
    return this.prisma.customerNotification.findMany({
      where: { customerId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  }

  async markNotificationRead(notificationId: string, customerId: string) {
    return this.prisma.customerNotification.updateMany({
      where: { id: notificationId, customerId },
      data: { isRead: true },
    });
  }
}
