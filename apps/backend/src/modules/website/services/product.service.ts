import type { PrismaClient } from "../../../database/generated/client/client.js";
import { ProductRepository } from "../repositories/product.repository.js";
import { StoreRepository } from "../repositories/store.repository.js";
import type { GetProductsInput } from "@fillcart/validations";
import { ApiError } from "../utils/ApiError.js";
import { formatProduct } from "../utils/serialize.js";

export type GetProductsQuery = Partial<GetProductsInput["query"]>;

export interface GetProductsResult {
  items: Array<Record<string, unknown> | null>;
  page: number | undefined;
  limit: number | undefined;
  total: number;
  totalPages: number;
}

export interface ProductDetailResponse extends Record<string, unknown> {
  related: Array<Record<string, unknown> | null>;
}

export class ProductService {
  private readonly productRepo: ProductRepository;
  private readonly storeRepo: StoreRepository;

  constructor(prisma: PrismaClient) {
    this.productRepo = new ProductRepository(prisma);
    this.storeRepo = new StoreRepository(prisma);
  }

  async getProducts(query: GetProductsQuery = {}): Promise<GetProductsResult> {
    const [{ items, total }, requestedStore] = await Promise.all([
      this.productRepo.findMany({
        categorySlug: query.category,
        storeSlug: query.store,
        brand: query.brand,
        subcategory: query.subcategory,
        inStock: query.inStock,
        minPrice: query.minPrice,
        maxPrice: query.maxPrice,
        q: query.q,
        sort: query.sort,
        page: query.page,
        limit: query.limit,
      }),
      query.store ? this.storeRepo.findBySlug(query.store) : Promise.resolve(null),
    ]);

    const limitValue = query.limit ?? 20;
    const totalPages = Math.ceil(total / limitValue) || 1;
    const storeRef = requestedStore
      ? { id: requestedStore.id, name: requestedStore.name, slug: requestedStore.slug }
      : null;

    return {
      items: items.map((item) => {
        const formatted = formatProduct(item);
        if (!storeRef || !formatted) return formatted;
        return {
          ...formatted,
          store: storeRef,
          storeId: storeRef.id,
          storeName: storeRef.name,
          storeSlug: storeRef.slug,
        };
      }),
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
    };
  }

  async getProductBySlug(slug: string): Promise<ProductDetailResponse> {
    const product = await this.productRepo.findBySlug(slug);
    if (!product) {
      throw new ApiError(404, `Product with slug '${slug}' not found`, "NOT_FOUND");
    }

    const related = await this.productRepo.findRelated(product.categoryId, product.slug, 8);

    return {
      ...(formatProduct(product) as Record<string, unknown>),
      related: related.map(formatProduct),
    };
  }
}
