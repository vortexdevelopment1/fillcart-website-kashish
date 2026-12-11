import type { PrismaClient,  WebsiteCategory, Prisma, WebsiteStore  } from "../../../database/generated/client/client.js";
import { matchesWordPrefix } from "../utils/searchMatch.js";

const SEARCH_PRODUCT_INCLUDE = {
  category: {
    select: { id: true, name: true, slug: true },
  },
  store: {
    select: { id: true, name: true, slug: true },
  },
} satisfies Prisma.WebsiteProductInclude;

export type SearchProductWithRelations = Prisma.WebsiteProductGetPayload<{
  include: typeof SEARCH_PRODUCT_INCLUDE;
}>;

export interface SearchAllOptions {
  q: string;
  limit?: number;
  category?: string;
  store?: string;
}

export interface SearchAllResult {
  products: SearchProductWithRelations[];
  stores: WebsiteStore[];
  categories: WebsiteCategory[];
}

export interface SearchSuggestion {
  name: string;
  type: "product" | "store" | "category";
  slug: string;
}

export class SearchRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async searchAll(
    queryOrOptions: SearchAllOptions | string,
    maybeLimit?: number
  ): Promise<SearchAllResult> {
    let q: string;
    let limit: number;
    let category: string | undefined;
    let store: string | undefined;

    if (typeof queryOrOptions === "string") {
      q = queryOrOptions;
      limit = maybeLimit ?? 8;
    } else {
      q = queryOrOptions.q;
      limit = queryOrOptions.limit ?? 8;
      category = queryOrOptions.category;
      store = queryOrOptions.store;
    }

    const andClauses: Prisma.WebsiteProductWhereInput[] = [
      {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { brand: { contains: q, mode: "insensitive" } },
        ],
      },
    ];

    if (category) {
      andClauses.push({ category: { slug: category } });
    }

    if (store) {
      andClauses.push({
        OR: [
          { store: { slug: store } },
          { storeProducts: { some: { store: { slug: store } } } },
        ],
      });
    }

    const productWhere: Prisma.WebsiteProductWhereInput = {
      isActive: true,
      AND: andClauses,
    };

    const candidateLimit = Math.max(limit * 4, 24);

    const [rawProducts, rawStores, rawCategories] = await Promise.all([
      this.prisma.websiteProduct.findMany({
        where: productWhere,
        include: SEARCH_PRODUCT_INCLUDE,
        take: candidateLimit,
        orderBy: [{ isPopular: "desc" }, { name: "asc" }],
      }),
      this.prisma.websiteStore.findMany({
        where: {
          isActive: true,
          name: { contains: q, mode: "insensitive" },
        },
        take: candidateLimit,
        orderBy: { name: "asc" },
      }),
      this.prisma.websiteCategory.findMany({
        where: {
          isActive: true,
          name: { contains: q, mode: "insensitive" },
        },
        take: candidateLimit,
        orderBy: { position: "asc" },
      }),
    ]);

    const products = rawProducts
      .filter((p) => matchesWordPrefix(p.name, q) || matchesWordPrefix(p.brand, q))
      .slice(0, limit);
    const stores = rawStores.filter((s) => matchesWordPrefix(s.name, q)).slice(0, limit);
    const categories = rawCategories.filter((c) => matchesWordPrefix(c.name, q)).slice(0, limit);

    return { products, stores, categories };
  }

  async searchSuggestions(q: string, maxTotal = 8): Promise<SearchSuggestion[]> {
    const candidateLimit = Math.max(maxTotal * 4, 24);

    const [rawProducts, rawStores, rawCategories] = await Promise.all([
      this.prisma.websiteProduct.findMany({
        where: {
          isActive: true,
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { brand: { contains: q, mode: "insensitive" } },
          ],
        },
        select: { name: true, brand: true, slug: true },
        take: candidateLimit,
        orderBy: [{ isPopular: "desc" }, { name: "asc" }],
      }),
      this.prisma.websiteStore.findMany({
        where: {
          isActive: true,
          name: { contains: q, mode: "insensitive" },
        },
        select: { name: true, slug: true },
        take: 12,
        orderBy: { name: "asc" },
      }),
      this.prisma.websiteCategory.findMany({
        where: {
          isActive: true,
          name: { contains: q, mode: "insensitive" },
        },
        select: { name: true, slug: true },
        take: 12,
        orderBy: { position: "asc" },
      }),
    ]);

    const products = rawProducts.filter(
      (p) => matchesWordPrefix(p.name, q) || matchesWordPrefix(p.brand, q)
    );
    const stores = rawStores.filter((s) => matchesWordPrefix(s.name, q)).slice(0, 3);
    const categories = rawCategories.filter((c) => matchesWordPrefix(c.name, q)).slice(0, 3);

    const suggestions: SearchSuggestion[] = [];

    for (const p of products) {
      if (suggestions.length >= maxTotal) break;
      suggestions.push({
        name: p.name,
        type: "product",
        slug: p.slug,
      });
    }

    for (const s of stores) {
      if (suggestions.length >= maxTotal) break;
      suggestions.push({
        name: s.name,
        type: "store",
        slug: s.slug,
      });
    }

    for (const c of categories) {
      if (suggestions.length >= maxTotal) break;
      suggestions.push({
        name: c.name,
        type: "category",
        slug: c.slug,
      });
    }

    return suggestions.slice(0, maxTotal);
  }
}
