import type { PrismaClient,  WebsiteNewsletterSubscriber  } from "../../../database/generated/client/client.js";

export class NewsletterRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async subscribe(email: string): Promise<WebsiteNewsletterSubscriber> {
    return this.prisma.websiteNewsletterSubscriber.upsert({
      where: { email },
      update: { status: "SUBSCRIBED" },
      create: {
        email,
        status: "SUBSCRIBED",
      },
    });
  }
}
