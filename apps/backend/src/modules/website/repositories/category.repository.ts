import type { PrismaClient,  WebsiteCategory, Prisma  } from "../../../database/generated/client/client.js";

export interface CategoryDetailResult {
  category: WebsiteCategory;
  subcategories: Array<{ slug: string; name: string; count: number }>;
  brands: Array<{ name: string; count: number }>;
  priceRange: { min: number; max: number };
}

export class CategoryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll({
    isFeatured,
    take,
  }: { isFeatured?: boolean; take?: number } = {}): Promise<WebsiteCategory[]> {
    const where: Prisma.WebsiteCategoryWhereInput = { isActive: true };
    if (isFeatured !== undefined) {
      where.isFeatured = isFeatured;
    }

    return this.prisma.websiteCategory.findMany({
      where,
      orderBy: { position: "asc" },
      take: take || undefined,
    });
  }

  async findBySlug(slug: string): Promise<WebsiteCategory | null> {
    return this.prisma.websiteCategory.findUnique({
      where: { slug },
    });
  }

  async getCategoryDetail(slug: string): Promise<CategoryDetailResult | null> {
    const category = await this.prisma.websiteCategory.findUnique({
      where: { slug },
    });
    if (!category || !category.isActive) {
      return null;
    }

    // Aggregate subcategories, brands, and priceRange from products belonging to this category
    const products = await this.prisma.websiteProduct.findMany({
      where: {
        categoryId: category.id,
        isActive: true,
      },
      select: {
        id: true,
        subcategory: true,
        brand: true,
        price: true,
      },
    });

    // 1. Subcategories with count
    const subcategoryMap = new Map<string, { slug: string; name: string; count: number }>();
    for (const p of products) {
      if (p.subcategory && p.subcategory.trim()) {
        const subName = p.subcategory.trim();
        const subSlug = subName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        if (!subcategoryMap.has(subSlug)) {
          subcategoryMap.set(subSlug, { slug: subSlug, name: subName, count: 0 });
        }
        subcategoryMap.get(subSlug)!.count++;
      }
    }
    const subcategories = Array.from(subcategoryMap.values()).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name)
    );

    // 2. Brands with count
    const brandMap = new Map<string, number>();
    for (const p of products) {
      if (p.brand && p.brand.trim() && p.brand.trim() !== "Local") {
        const bName = p.brand.trim();
        brandMap.set(bName, (brandMap.get(bName) || 0) + 1);
      }
    }
    const brands = Array.from(brandMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    // 3. Price range
    let minPrice = 0;
    let maxPrice = 0;
    if (products.length > 0) {
      const prices = products.map((p) => Number(p.price) || 0);
      minPrice = Math.min(...prices);
      maxPrice = Math.max(...prices);
    }

    return {
      category,
      subcategories,
      brands,
      priceRange: { min: minPrice, max: maxPrice },
    };
  }
}
