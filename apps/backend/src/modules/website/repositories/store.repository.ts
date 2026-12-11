import type { PrismaClient,  Prisma, WebsiteStore  } from "../../../database/generated/client/client.js";

const STORE_PRODUCT_INCLUDE = {
  category: {
    select: { id: true, name: true, slug: true },
  },
  store: {
    select: { id: true, name: true, slug: true },
  },
} satisfies Prisma.WebsiteProductInclude;

export type StoreProductWithRelations = Prisma.WebsiteProductGetPayload<{
  include: typeof STORE_PRODUCT_INCLUDE;
}>;

export class StoreRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll({ q }: { q?: string } = {}): Promise<WebsiteStore[]> {
    const where: Prisma.WebsiteStoreWhereInput = { isActive: true };
    if (q) {
      where.name = { contains: q, mode: "insensitive" };
    }

    return this.prisma.websiteStore.findMany({
      where,
      orderBy: { name: "asc" },
    });
  }

  async findBySlug(slug: string): Promise<WebsiteStore | null> {
    return this.prisma.websiteStore.findUnique({
      where: { slug },
    });
  }

  async findProductsByStoreId(
    storeId: string,
    limit = 24
  ): Promise<StoreProductWithRelations[]> {
    const storeProducts = await this.prisma.websiteStoreProduct.findMany({
      where: {
        storeId,
        product: { isActive: true },
      },
      include: {
        product: {
          include: STORE_PRODUCT_INCLUDE,
        },
      },
      take: limit,
      orderBy: { createdAt: "asc" },
    });

    return storeProducts.map((sp) => sp.product);
  }
}
