import type { PrismaClient } from "../../../database/generated/client/client.js";
import { OfferRepository } from "../repositories/offer.repository.js";
import type { GetOffersInput } from "@fillcart/validations";
import { formatOffer } from "../utils/serialize.js";

export type GetOffersParams = {
  type?: GetOffersInput["query"]["type"];
};

export class OfferService {
  private readonly offerRepo: OfferRepository;

  constructor(prisma: PrismaClient) {
    this.offerRepo = new OfferRepository(prisma);
  }

  async getOffers({ type }: GetOffersParams = {}): Promise<Array<Record<string, unknown> | null>> {
    const offers = await this.offerRepo.findAll({ type });
    return offers.map(formatOffer);
  }
}
