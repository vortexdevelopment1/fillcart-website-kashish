import type { PrismaClient,  Prisma  } from "../../../database/generated/client/client.js";
import { matchesWordPrefix } from "../utils/searchMatch.js";

const PRODUCT_INCLUDE = {
  category: {
    select: { id: true, name: true, slug: true },
  },
  store: {
    select: { id: true, name: true, slug: true },
  },
} satisfies Prisma.WebsiteProductInclude;

export type ProductWithRelations = Prisma.WebsiteProductGetPayload<{
  include: typeof PRODUCT_INCLUDE;
}>;

export interface FindManyProductsOptions {
  categorySlug?: string;
  storeSlug?: string;
  brand?: string;
  subcategory?: string;
  inStock?: boolean | null;
  minPrice?: number;
  maxPrice?: number;
  q?: string;
  sort?: string;
  page?: number;
  limit?: number;
}

export class ProductRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findBySection(flagKey: string, limit = 12): Promise<ProductWithRelations[]> {
    const where = {
      [flagKey]: true,
      isActive: true,
    } as Prisma.WebsiteProductWhereInput;

    return this.prisma.websiteProduct.findMany({
      where,
      include: PRODUCT_INCLUDE,
      take: limit,
      orderBy: { id: "asc" },
    });
  }

  async findMany({
    categorySlug,
    storeSlug,
    brand,
    subcategory,
    inStock,
    minPrice,
    maxPrice,
    q,
    sort = "popular",
    page = 1,
    limit = 20,
  }: FindManyProductsOptions = {}): Promise<{ items: ProductWithRelations[]; total: number }> {
    const where: Prisma.WebsiteProductWhereInput = { isActive: true };

    if (categorySlug) {
      where.category = { slug: categorySlug };
    }

    if (storeSlug) {
      where.OR = [
        { store: { slug: storeSlug } },
        { storeProducts: { some: { store: { slug: storeSlug } } } },
      ];
    }

    if (brand) {
      const brandList = brand
        .split(",")
        .map((b) => b.trim())
        .filter(Boolean);
      if (brandList.length === 1) {
        where.brand = { equals: brandList[0], mode: "insensitive" };
      } else if (brandList.length > 1) {
        where.brand = { in: brandList };
      }
    }

    if (subcategory) {
      where.subcategory = { equals: subcategory, mode: "insensitive" };
    }

    if (inStock !== undefined && inStock !== null) {
      where.inStock = Boolean(inStock);
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) where.price.gte = minPrice;
      if (maxPrice !== undefined) where.price.lte = maxPrice;
    }

    if (q) {
      const qFilter: Prisma.WebsiteProductWhereInput[] = [
        { name: { contains: q, mode: "insensitive" } },
        { brand: { contains: q, mode: "insensitive" } },
      ];
      if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: qFilter }];
        delete where.OR;
      } else {
        where.OR = qFilter;
      }
    }

    const skip = (page - 1) * limit;

    if (sort === "discount" || (q && q.trim().length > 0)) {
      const candidates = await this.prisma.websiteProduct.findMany({
        where,
        include: PRODUCT_INCLUDE,
      });

      const allMatching =
        q && q.trim().length > 0
          ? candidates.filter(
              (p) => matchesWordPrefix(p.name, q) || matchesWordPrefix(p.brand, q)
            )
          : candidates;

      if (sort === "discount") {
        allMatching.sort((a, b) => {
          const mrpA = Number(a.mrp) || Number(a.price) || 0;
          const priceA = Number(a.price) || 0;
          const discA = mrpA > priceA && mrpA > 0 ? (mrpA - priceA) / mrpA : 0;

          const mrpB = Number(b.mrp) || Number(b.price) || 0;
          const priceB = Number(b.price) || 0;
          const discB = mrpB > priceB && mrpB > 0 ? (mrpB - priceB) / mrpB : 0;

          if (discB !== discA) return discB - discA;
          return a.id.localeCompare(b.id);
        });
      } else if (sort === "price_asc") {
        allMatching.sort((a, b) => Number(a.price) - Number(b.price) || a.id.localeCompare(b.id));
      } else if (sort === "price_desc") {
        allMatching.sort((a, b) => Number(b.price) - Number(a.price) || a.id.localeCompare(b.id));
      } else if (sort === "rating") {
        allMatching.sort(
          (a, b) =>
            Number(b.rating) - Number(a.rating) ||
            Number(b.reviewCount) - Number(a.reviewCount) ||
            a.id.localeCompare(b.id)
        );
      } else {
        allMatching.sort(
          (a, b) => Number(b.isPopular) - Number(a.isPopular) || a.id.localeCompare(b.id)
        );
      }

      const total = allMatching.length;
      const items = allMatching.slice(skip, skip + limit);
      return { items, total };
    }

    let orderBy: Prisma.WebsiteProductOrderByWithRelationInput[] = [{ isPopular: "desc" }, { id: "asc" }];
    if (sort === "price_asc") {
      orderBy = [{ price: "asc" }, { id: "asc" }];
    } else if (sort === "price_desc") {
      orderBy = [{ price: "desc" }, { id: "asc" }];
    } else if (sort === "rating") {
      orderBy = [{ rating: "desc" }, { reviewCount: "desc" }, { id: "asc" }];
    }

    const [items, total] = await Promise.all([
      this.prisma.websiteProduct.findMany({
        where,
        include: PRODUCT_INCLUDE,
        orderBy,
        skip,
        take: limit,
      }),
      this.prisma.websiteProduct.count({ where }),
    ]);

    return { items, total };
  }

  async findByStoreId(storeId: string, limit = 24): Promise<ProductWithRelations[]> {
    const storeProducts = await this.prisma.websiteStoreProduct.findMany({
      where: {
        storeId,
        product: { isActive: true },
      },
      include: {
        product: {
          include: PRODUCT_INCLUDE,
        },
      },
      take: limit,
      orderBy: { createdAt: "asc" },
    });

    return storeProducts.map((sp) => sp.product);
  }

  async findBySlug(slug: string): Promise<ProductWithRelations | null> {
    return this.prisma.websiteProduct.findUnique({
      where: { slug },
      include: PRODUCT_INCLUDE,
    });
  }

  async findRelated(
    categoryId: string | null | undefined,
    excludeSlug: string,
    limit = 8
  ): Promise<ProductWithRelations[]> {
    if (!categoryId) return [];

    return this.prisma.websiteProduct.findMany({
      where: {
        categoryId,
        slug: { not: excludeSlug },
        isActive: true,
      },
      include: PRODUCT_INCLUDE,
      take: limit,
      orderBy: { id: "asc" },
    });
  }
}
