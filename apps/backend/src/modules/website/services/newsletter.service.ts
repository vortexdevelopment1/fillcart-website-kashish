import type { PrismaClient } from "../../../database/generated/client/client.js";
import { NewsletterRepository } from "../repositories/newsletter.repository.js";
import type { CreateNewsletterSubscriptionInput } from "@fillcart/validations";

export type NewsletterSubscribePayload = CreateNewsletterSubscriptionInput["body"];

export interface NewsletterSubscribeResult {
  id: string;
  email?: string;
  message: string;
}

export class NewsletterService {
  private readonly newsletterRepo: NewsletterRepository;

  constructor(prisma: PrismaClient) {
    this.newsletterRepo = new NewsletterRepository(prisma);
  }

  async subscribe(payload: NewsletterSubscribePayload): Promise<NewsletterSubscribeResult> {
    if (payload.honeypot || payload._hp) {
      return { id: "spam-filtered", message: "Subscribed successfully" };
    }

    const record = await this.newsletterRepo.subscribe(payload.email);

    return {
      id: record.id,
      email: record.email,
      message: "Subscribed successfully",
    };
  }
}
