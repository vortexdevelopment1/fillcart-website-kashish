import type { PrismaClient } from "../../../database/generated/client/client.js";
import {
  CategoryRepository,
  type CategoryDetailResult,
} from "../repositories/category.repository.js";
import { ApiError } from "../utils/ApiError.js";
import { serialize } from "../utils/serialize.js";

export interface GetCategoriesParams {
  featured?: boolean;
}

export interface CategoryListItem extends Record<string, unknown> {
  heroImage: unknown;
  banner: unknown;
}

export interface CategoryDetailResponse extends Record<string, unknown> {
  heroImage: unknown;
  banner: unknown;
  hero: {
    title: unknown;
    subtitle: unknown;
    image: unknown;
  };
  subcategories: CategoryDetailResult["subcategories"];
  brands: CategoryDetailResult["brands"];
  priceRange: CategoryDetailResult["priceRange"];
}

export class CategoryService {
  private readonly categoryRepo: CategoryRepository;

  constructor(prisma: PrismaClient) {
    this.categoryRepo = new CategoryRepository(prisma);
  }

  async getCategories({ featured }: GetCategoriesParams = {}): Promise<CategoryListItem[]> {
    const categories = await this.categoryRepo.findAll({
      isFeatured: featured,
    });
    return categories.map((c) => {
      const s = serialize(c) as Record<string, unknown>;
      return {
        ...s,
        heroImage: s.heroImage || s.imageUrl || null,
        banner: s.heroImage || s.imageUrl || null,
      };
    });
  }

  async getCategoryBySlug(slug: string): Promise<CategoryDetailResponse> {
    const detail = await this.categoryRepo.getCategoryDetail(slug);
    if (!detail) {
      throw new ApiError(404, `Category with slug '${slug}' not found`, "NOT_FOUND");
    }

    const c = serialize(detail.category) as Record<string, unknown>;
    return {
      ...c,
      heroImage: c.heroImage || c.imageUrl || null,
      banner: c.heroImage || c.imageUrl || null,
      hero: {
        title: c.heroTitle || c.name,
        subtitle: c.heroSubtitle || c.subtitle || null,
        image: c.heroImage || c.imageUrl || null,
      },
      subcategories: detail.subcategories,
      brands: detail.brands,
      priceRange: detail.priceRange,
    };
  }
}
