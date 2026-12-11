import type { PrismaClient } from "../../../database/generated/client/client.js";

export class CatalogRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getHomeFeed() {
    const [categories, stores, featuredProducts] = await Promise.all([
      this.prisma.category.findMany({
        
        orderBy: { name: "asc" },
        take: 12,
      }),
      this.prisma.store.findMany({
        where: { isOnline: true },
        take: 10,
      }),
      this.prisma.product.findMany({
        where: { isAvailable: true, deletedAt: null },
        include: { variants: { take: 1 } },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

    return { categories, stores, featuredProducts };
  }

  async listCategories() {
    return this.prisma.category.findMany({
      
      include: { subCategories: { where: { isActive: true } } },
      orderBy: { name: "asc" },
    });
  }

  async listProductsByCategory(categoryId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where: { category: categoryId, isAvailable: true, deletedAt: null },
        include: { variants: true },
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.product.count({ where: { category: categoryId, isAvailable: true, deletedAt: null } }),
    ]);
    return { items, total, page, limit };
  }

  async listBrands() {
    const products = await this.prisma.product.findMany({
      where: { isAvailable: true, deletedAt: null, brand: { not: null } },
      select: { brand: true },
      distinct: ["brand"],
    });
    return products
      .map((p) => p.brand)
      .filter((b): b is string => Boolean(b))
      .map((name) => ({ id: name.toLowerCase().replace(/\s+/g, "-"), name }));
  }

  async listProductsByBrand(brand: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where: { brand: { equals: brand, mode: "insensitive" }, isAvailable: true, deletedAt: null },
        include: { variants: true },
        skip,
        take: limit,
      }),
      this.prisma.product.count({
        where: { brand: { equals: brand, mode: "insensitive" }, isAvailable: true, deletedAt: null },
      }),
    ]);
    return { items, total, page, limit };
  }

  async listProducts(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where: { isAvailable: true, deletedAt: null },
        include: { variants: true },
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.product.count({ where: { isAvailable: true, deletedAt: null } }),
    ]);
    return { items, total, page, limit };
  }

  async getProductById(productId: string) {
    return this.prisma.product.findFirst({
      where: { id: productId, isAvailable: true, deletedAt: null },
      include: {
        variants: true,
        store: { select: { id: true, storeName: true, isOnline: true } },
      },
    });
  }

  async search(query: string, limit = 20) {
    const [products, categories, stores] = await Promise.all([
      this.prisma.product.findMany({
        where: {
          isAvailable: true,
          deletedAt: null,
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { brand: { contains: query, mode: "insensitive" } },
            { category: { contains: query, mode: "insensitive" } },
          ],
        },
        include: { variants: { take: 1 } },
        take: limit,
      }),
      this.prisma.category.findMany({
        where: { name: { contains: query, mode: "insensitive" } },
        take: 10,
      }),
      this.prisma.store.findMany({
        where: { isOnline: true, storeName: { contains: query, mode: "insensitive" } },
        take: 10,
      }),
    ]);

    return { products, categories, stores };
  }

  async getSearchSuggestions(query: string) {
    const products = await this.prisma.product.findMany({
      where: {
        isAvailable: true,
        deletedAt: null,
        ...(query ? { name: { contains: query, mode: "insensitive" } } : {}),
      },
      select: { id: true, name: true },
      take: 8,
    });
    return products.map((p) => p.name);
  }

  async getStoreById(storeId: string) {
    return this.prisma.store.findUnique({
      where: { id: storeId },
      include: {
        products: {
          where: { isAvailable: true, deletedAt: null },
          include: { variants: { take: 1 } },
          take: 50,
        },
      },
    });
  }

  async ensureCustomerProfileId(userId: string): Promise<string> {
    const profile = await this.prisma.customerProfile.upsert({
      where: { userId },
      create: { userId, settings: { create: {} } },
      update: {},
      select: { id: true },
    });
    return profile.id;
  }

  async getWishlist(customerId: string) {
    return this.prisma.wishlistItem.findMany({
      where: { customerId },
      include: { product: { include: { variants: { take: 1 } } } },
      orderBy: { createdAt: "desc" },
    });
  }

  async addToWishlist(customerId: string, productId: string) {
    return this.prisma.wishlistItem.upsert({
      where: { customerId_productId: { customerId, productId } },
      create: { customerId, productId },
      update: {},
    });
  }

  async removeFromWishlist(customerId: string, productId: string) {
    return this.prisma.wishlistItem.deleteMany({
      where: { customerId, productId },
    });
  }
}
