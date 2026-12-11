import type { PrismaClient } from "../../../database/generated/client/client.js";
import { FaqRepository, type FaqCategory } from "../repositories/faq.repository.js";

export interface FaqFilters {
  category?: string;
  q?: string;
}

export class FaqService {
  private readonly faqRepo: FaqRepository;

  constructor(prisma: PrismaClient) {
    this.faqRepo = new FaqRepository(prisma);
  }

  getFaqs(filters: FaqFilters = {}): FaqCategory[] {
    return this.faqRepo.findAll(filters);
  }
}
