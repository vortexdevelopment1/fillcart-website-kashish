import type { PrismaClient,  Prisma, WebsiteProductReview  } from "../../../database/generated/client/client.js";

const REVIEW_PRODUCT_SELECT = {
  id: true,
  slug: true,
  name: true,
  price: true,
  primaryImageUrl: true,
} satisfies Prisma.WebsiteProductSelect;

export type ReviewProductSummary = Prisma.WebsiteProductGetPayload<{
  select: typeof REVIEW_PRODUCT_SELECT;
}>;

export interface RatingSummary {
  average: number;
  count: number;
  distribution: Record<number, number>;
}

export class ReviewRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findProduct(slugOrId?: string | null): Promise<ReviewProductSummary | null> {
    if (!slugOrId) return null;
    return this.prisma.websiteProduct.findFirst({
      where: {
        isActive: true,
        OR: [{ id: slugOrId }, { slug: slugOrId }],
      },
      select: REVIEW_PRODUCT_SELECT,
    });
  }

  async findReviewByUserAndProduct(
    productId: string,
    userId: string
  ): Promise<WebsiteProductReview | null> {
    return this.prisma.websiteProductReview.findUnique({
      where: {
        productId_userId: { productId, userId },
      },
    });
  }

  async checkVerifiedPurchase(productId: string, userId: string): Promise<boolean> {
    const deliveredItem = await this.prisma.websiteOrderItem.findFirst({
      where: {
        productId,
        order: {
          userId,
          status: "DELIVERED",
        },
      },
    });
    return Boolean(deliveredItem);
  }

  async getUserFullName(userId: string): Promise<string | null> {
    const profile = await this.prisma.websiteCustomerProfile.findUnique({
      where: { userId },
      select: { fullName: true },
    });
    return profile?.fullName || null;
  }

  async findProductReviews(
    productId: string,
    { sort = "recent", skip = 0, take = 10 }: { sort?: string; skip?: number; take?: number }
  ): Promise<{ reviews: WebsiteProductReview[]; total: number }> {
    let orderBy: Prisma.WebsiteProductReviewOrderByWithRelationInput = { createdAt: "desc" };
    if (sort === "rating_desc") {
      orderBy = { rating: "desc" };
    } else if (sort === "rating_asc") {
      orderBy = { rating: "asc" };
    }

    const [reviews, total] = await Promise.all([
      this.prisma.websiteProductReview.findMany({
        where: { productId },
        orderBy,
        skip,
        take,
      }),
      this.prisma.websiteProductReview.count({
        where: { productId },
      }),
    ]);

    return { reviews, total };
  }

  async getRatingSummary(productId: string): Promise<RatingSummary> {
    const reviews = await this.prisma.websiteProductReview.findMany({
      where: { productId },
      select: { rating: true },
    });

    const count = reviews.length;
    const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;

    for (const r of reviews) {
      sum += r.rating;
      const current = distribution[r.rating];
      if (current !== undefined) {
        distribution[r.rating] = current + 1;
      }
    }

    const average = count > 0 ? Math.round((sum / count) * 10) / 10 : 0;
    return { average, count, distribution };
  }

  async createReview(data: Prisma.WebsiteProductReviewUncheckedCreateInput): Promise<WebsiteProductReview> {
    return this.prisma.websiteProductReview.create({
      data,
    });
  }

  async updateReview(
    id: string,
    data: Prisma.WebsiteProductReviewUncheckedUpdateInput
  ): Promise<WebsiteProductReview> {
    return this.prisma.websiteProductReview.update({
      where: { id },
      data,
    });
  }

  async deleteReview(id: string): Promise<WebsiteProductReview> {
    return this.prisma.websiteProductReview.delete({
      where: { id },
    });
  }
}
