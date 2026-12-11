import type { PrismaClient,  Prisma  } from "../../../database/generated/client/client.js";

const WISHLIST_PRODUCT_INCLUDE = {
  category: { select: { id: true, name: true, slug: true } },
  store: { select: { id: true, name: true, slug: true } },
} satisfies Prisma.WebsiteProductInclude;

export type WishlistProductWithRelations = Prisma.WebsiteProductGetPayload<{
  include: typeof WISHLIST_PRODUCT_INCLUDE;
}>;

export type WishlistItemWithProduct = Prisma.WebsiteWishlistItemGetPayload<{
  include: { product: { include: typeof WISHLIST_PRODUCT_INCLUDE } };
}>;

export class WishlistRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findProduct(identifier: string): Promise<WishlistProductWithRelations | null> {
    return this.prisma.websiteProduct.findFirst({
      where: {
        isActive: true,
        OR: [{ id: identifier }, { slug: identifier }],
      },
      include: WISHLIST_PRODUCT_INCLUDE,
    });
  }

  async getItems(userId: string): Promise<WishlistItemWithProduct[]> {
    return this.prisma.websiteWishlistItem.findMany({
      where: { userId },
      include: {
        product: {
          include: WISHLIST_PRODUCT_INCLUDE,
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async addItem(userId: string, productId: string): Promise<WishlistItemWithProduct> {
    return this.prisma.websiteWishlistItem.upsert({
      where: { userId_productId: { userId, productId } },
      update: {},
      create: { userId, productId },
      include: {
        product: {
          include: WISHLIST_PRODUCT_INCLUDE,
        },
      },
    });
  }

  async removeItem(userId: string, productId: string): Promise<Prisma.BatchPayload> {
    return this.prisma.websiteWishlistItem.deleteMany({
      where: { userId, productId },
    });
  }
}
