import type { PrismaClient } from "../../../database/generated/client/client.js";
import { StoreRepository } from "../repositories/store.repository.js";
import { ProductRepository } from "../repositories/product.repository.js";
import type { GetStoresInput } from "@fillcart/validations";
import { ApiError } from "../utils/ApiError.js";
import { formatStore, formatProduct, type UserCoords } from "../utils/serialize.js";

export type GetStoresParams = Partial<GetStoresInput["query"]>;

export interface StoreDetailResponse extends Record<string, unknown> {
  products: Array<Record<string, unknown>>;
}

export class StoreService {
  private readonly storeRepo: StoreRepository;
  private readonly productRepo: ProductRepository;

  constructor(prisma: PrismaClient) {
    this.storeRepo = new StoreRepository(prisma);
    this.productRepo = new ProductRepository(prisma);
  }

  async getStores({ q, lat, lng, sort }: GetStoresParams = {}): Promise<Array<Record<string, unknown> | null>> {
    const stores = await this.storeRepo.findAll({ q });
    const userCoords: UserCoords | null =
      lat !== undefined && lng !== undefined && !isNaN(Number(lat)) && !isNaN(Number(lng))
        ? { lat: Number(lat), lng: Number(lng) }
        : null;

    const formatted = stores.map((s) => formatStore(s, userCoords));

    if (sort === "distance") {
      formatted.sort((a, b) => {
        const aDist = a?.distanceKm as number | null | undefined;
        const bDist = b?.distanceKm as number | null | undefined;
        if (aDist == null && bDist == null) return 0;
        if (aDist == null) return 1;
        if (bDist == null) return -1;
        return aDist - bDist;
      });
    } else if (sort === "rating") {
      formatted.sort((a, b) => (Number(b?.rating) || 0) - (Number(a?.rating) || 0));
    } else if (sort === "name") {
      formatted.sort((a, b) => String(a?.name ?? "").localeCompare(String(b?.name ?? "")));
    }

    return formatted;
  }

  async getStoreBySlug(slug: string, coords: UserCoords = {}): Promise<StoreDetailResponse> {
    const store = await this.storeRepo.findBySlug(slug);
    if (!store) {
      throw new ApiError(404, `Store with slug '${slug}' not found`, "NOT_FOUND");
    }

    const userCoords: UserCoords | null =
      coords.lat !== undefined &&
      coords.lng !== undefined &&
      !isNaN(Number(coords.lat)) &&
      !isNaN(Number(coords.lng))
        ? { lat: Number(coords.lat), lng: Number(coords.lng) }
        : null;

    const products = await this.storeRepo.findProductsByStoreId(store.id, 24);
    const storeRef = { id: store.id, name: store.name, slug: store.slug };

    return {
      ...(formatStore(store, userCoords) as Record<string, unknown>),
      products: products.map((p) => ({
        ...(formatProduct(p) as Record<string, unknown>),
        store: storeRef,
        storeId: store.id,
        storeName: store.name,
        storeSlug: store.slug,
      })),
    };
  }
}
