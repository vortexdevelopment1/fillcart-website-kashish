import type { PrismaClient } from "../../../database/generated/client/client.js";

export class CartRepository {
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

  async getOrCreateCart(customerId: string) {
    return this.prisma.cart.upsert({
      where: { customerId },
      create: { customerId },
      update: {},
      include: { items: true },
    });
  }

  async addItem(
    cartId: string,
    productId: string,
    variantId: string | null,
    quantity: number,
    unitPrice: number
  ) {
    return this.prisma.cartItem.upsert({
      where: {
        cartId_productId_variantId: {
          cartId,
          productId,
          variantId: variantId ?? "",
        },
      },
      create: {
        cartId,
        productId,
        variantId: variantId ?? "",
        quantity,
        unitPrice,
      },
      update: {
        quantity: { increment: quantity },
        unitPrice,
      },
    });
  }

  async updateItemQuantity(itemId: string, quantity: number) {
    return this.prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity },
    });
  }

  async removeItem(itemId: string) {
    return this.prisma.cartItem.delete({
      where: { id: itemId },
    });
  }

  async clearCart(cartId: string) {
    return this.prisma.cartItem.deleteMany({
      where: { cartId },
    });
  }

  async updateDeliverySlot(cartId: string, deliveryMode: string, deliverySlot?: string | null) {
    return this.prisma.cart.update({
      where: { id: cartId },
      data: {
        deliveryMode,
        deliverySlot: deliverySlot ?? null,
      },
      include: { items: true },
    });
  }

  async setCoupon(cartId: string, couponCode: string | null) {
    return this.prisma.cart.update({
      where: { id: cartId },
      data: { couponCode },
      include: { items: true },
    });
  }

  async listActiveCoupons() {
    return this.prisma.promotion.findMany({
      where: { status: "ACTIVE", deletedAt: null },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
  }
}
