import type { PrismaClient } from "../../../database/generated/client/client.js";
import {
  SearchRepository,
  type SearchAllOptions,
  type SearchSuggestion,
} from "../repositories/search.repository.js";
import { formatProduct, formatStore } from "../utils/serialize.js";

export interface SearchCategorySummary {
  id: string;
  slug: string;
  name: string;
  iconName: string | null;
  imageUrl: string | null;
  colorToken: string | null;
}

export interface SearchAllResponse {
  products: Array<Record<string, unknown> | null>;
  stores: Array<Record<string, unknown> | null>;
  categories: SearchCategorySummary[];
}

export class SearchService {
  private readonly searchRepo: SearchRepository;

  constructor(prisma: PrismaClient) {
    this.searchRepo = new SearchRepository(prisma);
  }

  async searchAll(
    queryOrOptions: SearchAllOptions | string,
    maybeLimit?: number
  ): Promise<SearchAllResponse> {
    let q: string;
    let limit: number;
    let category: string | undefined;
    let store: string | undefined;

    if (typeof queryOrOptions === "object" && queryOrOptions !== null) {
      q = queryOrOptions.q;
      limit = queryOrOptions.limit ?? 8;
      category = queryOrOptions.category;
      store = queryOrOptions.store;
    } else {
      q = String(queryOrOptions ?? "");
      limit = maybeLimit ?? 8;
    }

    const raw = await this.searchRepo.searchAll({ q, limit, category, store });

    return {
      products: raw.products.map(formatProduct),
      stores: raw.stores.map((st) => formatStore(st)),
      categories: raw.categories.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        iconName: c.iconName,
        imageUrl: c.imageUrl,
        colorToken: c.colorToken,
      })),
    };
  }

  async getSuggestions(q: string): Promise<SearchSuggestion[]> {
    return this.searchRepo.searchSuggestions(q, 8);
  }
}
