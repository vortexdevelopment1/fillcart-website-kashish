import type { PrismaClient,  WebsiteCart, WebsiteCartItem, Prisma  } from "../../../database/generated/client/client.js";

const CART_ITEMS_INCLUDE = {
  items: {
    include: {
      store: { select: { id: true, name: true, slug: true } },
      product: {
        include: {
          store: { select: { id: true, name: true, slug: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" as const },
  },
} satisfies Prisma.WebsiteCartInclude;

export type CartWithItems = Prisma.WebsiteCartGetPayload<{ include: typeof CART_ITEMS_INCLUDE }>;
export type CartItemWithDetails = Prisma.WebsiteCartItemGetPayload<{
  include: typeof CART_ITEMS_INCLUDE.items.include;
}>;
export type CartProduct = Prisma.WebsiteProductGetPayload<{
  include: {
    store: { select: { id: true; name: true; slug: true } };
    category: { select: { id: true; name: true; slug: true } };
  };
}>;
export type CartStoreSummary = Prisma.WebsiteStoreGetPayload<{
  select: { id: true; name: true; slug: true };
}>;

function isPrismaUniqueError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code: unknown }).code === "P2002"
  );
}

export class CartRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findProduct(identifier: string): Promise<CartProduct | null> {
    return this.prisma.websiteProduct.findFirst({
      where: {
        isActive: true,
        OR: [{ id: identifier }, { slug: identifier }],
      },
      include: {
        store: { select: { id: true, name: true, slug: true } },
        category: { select: { id: true, name: true, slug: true } },
      },
    });
  }

  async findStore(identifier?: string | null): Promise<CartStoreSummary | null> {
    if (!identifier) return null;
    return this.prisma.websiteStore.findFirst({
      where: {
        isActive: true,
        OR: [{ id: identifier }, { slug: identifier }],
      },
      select: { id: true, name: true, slug: true },
    });
  }

  async getOrCreateCart(userId: string): Promise<CartWithItems | null> {
    let cart = await this.prisma.websiteCart.findUnique({
      where: { userId },
      include: CART_ITEMS_INCLUDE,
    });

    if (!cart) {
      try {
        cart = await this.prisma.websiteCart.create({
          data: { userId },
          include: CART_ITEMS_INCLUDE,
        });
      } catch (err: unknown) {
        if (isPrismaUniqueError(err)) {
          cart = await this.prisma.websiteCart.findUnique({
            where: { userId },
            include: CART_ITEMS_INCLUDE,
          });
        } else {
          throw err;
        }
      }
    }

    return cart;
  }

  async addItem(
    cartId: string,
    productId: string,
    quantity: number,
    storeId: string | null = null
  ): Promise<CartItemWithDetails | undefined> {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(async (tx) => {
          const existing = await tx.websiteCartItem.findFirst({
            where: { cartId, productId, storeId: storeId ?? null },
          });
          if (existing) {
            return tx.websiteCartItem.update({
              where: { id: existing.id },
              data: { quantity: { increment: quantity } },
              include: CART_ITEMS_INCLUDE.items.include,
            });
          }
          return tx.websiteCartItem.create({
            data: {
              cartId,
              productId,
              storeId: storeId ?? null,
              quantity,
            },
            include: CART_ITEMS_INCLUDE.items.include,
          });
        });
      } catch (err: unknown) {
        if (isPrismaUniqueError(err) && attempt < 2) {
          continue;
        }
        throw err;
      }
    }
    return undefined;
  }

  /**
   * Race-safe, idempotent merge upsert: avoids P2002 under concurrent calls and
   * preserves max(existing, incoming) quantity per (productId, storeId) instead of doubling.
   */
  async mergeItem(
    cartId: string,
    productId: string,
    quantity: number,
    storeId: string | null = null
  ): Promise<WebsiteCartItem | undefined> {
    const safeQty = Math.min(20, Math.max(1, quantity));

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(async (tx) => {
          const existing = await tx.websiteCartItem.findFirst({
            where: { cartId, productId, storeId: storeId ?? null },
          });
          if (existing) {
            const targetQty = Math.min(20, Math.max(existing.quantity, safeQty));
            if (targetQty === existing.quantity) {
              return existing;
            }
            return tx.websiteCartItem.update({
              where: { id: existing.id },
              data: { quantity: targetQty },
            });
          }
          return tx.websiteCartItem.create({
            data: {
              cartId,
              productId,
              storeId: storeId ?? null,
              quantity: safeQty,
            },
          });
        });
      } catch (err: unknown) {
        if (isPrismaUniqueError(err) && attempt < 2) {
          continue;
        }
        throw err;
      }
    }
    return undefined;
  }

  async updateItemQuantity(
    itemId: string,
    cartId: string,
    quantity: number
  ): Promise<CartItemWithDetails | null> {
    if (quantity === 0) {
      await this.prisma.websiteCartItem.deleteMany({
        where: { id: itemId, cartId },
      });
      return null;
    }

    return this.prisma.websiteCartItem.update({
      where: { id: itemId },
      data: { quantity },
      include: CART_ITEMS_INCLUDE.items.include,
    });
  }

  async removeItem(itemId: string, cartId: string): Promise<Prisma.BatchPayload> {
    return this.prisma.websiteCartItem.deleteMany({
      where: { id: itemId, cartId },
    });
  }

  async clearCart(cartId: string): Promise<Prisma.BatchPayload> {
    return this.prisma.websiteCartItem.deleteMany({
      where: { cartId },
    });
  }

  async updateAppliedCoupon(
    cartId: string,
    appliedCouponCode: string | null,
    tx: Prisma.TransactionClient | null = null
  ): Promise<WebsiteCart> {
    const client = tx || this.prisma;
    return client.websiteCart.update({
      where: { id: cartId },
      data: { appliedCouponCode },
    });
  }
}
