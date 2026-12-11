import type { PrismaClient,  Prisma, WebsiteProduct, WebsiteStockNotification  } from "../../../database/generated/client/client.js";

export interface StockNotificationLookup {
  productId: string;
  userId?: string | null;
  email?: string | null;
  phone?: string | null;
}

export class StockNotificationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findProductBySlugOrId(slugOrId: string): Promise<WebsiteProduct | null> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId);

    return this.prisma.websiteProduct.findFirst({
      where: isUuid
        ? { OR: [{ id: slugOrId }, { slug: slugOrId }] }
        : { slug: slugOrId },
    });
  }

  async findPendingNotification({
    productId,
    userId,
    email,
    phone,
  }: StockNotificationLookup): Promise<WebsiteStockNotification | null> {
    const conditions: Prisma.WebsiteStockNotificationWhereInput[] = [];

    if (userId) {
      conditions.push({ userId });
    }
    if (email) {
      conditions.push({ email });
    }
    if (phone) {
      conditions.push({ phone });
    }

    if (conditions.length === 0) {
      return null;
    }

    return this.prisma.websiteStockNotification.findFirst({
      where: {
        productId,
        status: "PENDING",
        OR: conditions,
      },
    });
  }

  async createNotification({
    productId,
    userId,
    email,
    phone,
  }: StockNotificationLookup): Promise<WebsiteStockNotification> {
    return this.prisma.websiteStockNotification.create({
      data: {
        productId,
        userId: userId || null,
        email: email || null,
        phone: phone || null,
        status: "PENDING",
      },
    });
  }

  async deleteUserNotification({
    productId,
    userId,
  }: {
    productId: string;
    userId: string;
  }): Promise<WebsiteStockNotification | null> {
    const existing = await this.prisma.websiteStockNotification.findFirst({
      where: {
        productId,
        userId,
        status: "PENDING",
      },
    });

    if (!existing) {
      return null;
    }

    return this.prisma.websiteStockNotification.delete({
      where: { id: existing.id },
    });
  }
}
