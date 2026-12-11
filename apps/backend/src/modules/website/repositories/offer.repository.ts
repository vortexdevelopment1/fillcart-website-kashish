import type { PrismaClient,  WebsiteOffer, Prisma  } from "../../../database/generated/client/client.js";

export class OfferRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll({ type }: { type?: string } = {}): Promise<WebsiteOffer[]> {
    const where: Prisma.WebsiteOfferWhereInput = { isActive: true };
    if (type) {
      where.type = type;
    }

    return this.prisma.websiteOffer.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });
  }
}
