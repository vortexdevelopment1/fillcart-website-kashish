import type { PrismaClient,  WebsiteCoupon, WebsiteCouponRedemption, Prisma  } from "../../../database/generated/client/client.js";

export class CouponRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByCode(rawCode?: string | null): Promise<WebsiteCoupon | null> {
    if (!rawCode) return null;
    const code = rawCode.trim().toUpperCase();
    return this.prisma.websiteCoupon.findUnique({
      where: { code },
    });
  }

  async countUserRedemptions(couponId: string, userId: string): Promise<number> {
    return this.prisma.websiteCouponRedemption.count({
      where: { couponId, userId },
    });
  }

  async countTotalRedemptions(couponId: string): Promise<number> {
    return this.prisma.websiteCouponRedemption.count({
      where: { couponId },
    });
  }

  async createRedemption(
    couponId: string,
    userId: string,
    orderId: string,
    tx: Prisma.TransactionClient | null = null
  ): Promise<WebsiteCouponRedemption> {
    const client = tx || this.prisma;
    return client.websiteCouponRedemption.create({
      data: {
        couponId,
        userId,
        orderId,
      },
    });
  }

  async deleteRedemptionByOrderId(
    orderId: string,
    tx: Prisma.TransactionClient | null = null
  ): Promise<Prisma.BatchPayload> {
    const client = tx || this.prisma;
    return client.websiteCouponRedemption.deleteMany({
      where: { orderId },
    });
  }
}
