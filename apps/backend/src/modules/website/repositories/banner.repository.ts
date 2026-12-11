import type { PrismaClient,  WebsiteBanner  } from "../../../database/generated/client/client.js";

export class BannerRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findActiveBanners(placement = "home_hero"): Promise<WebsiteBanner[]> {
    return this.prisma.websiteBanner.findMany({
      where: {
        placement,
        isActive: true,
      },
      orderBy: {
        displayOrder: "asc",
      },
    });
  }
}
