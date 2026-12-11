import type { PrismaClient } from "../../../database/generated/client/client.js";
import { WishlistRepository } from "../repositories/wishlist.repository.js";
import { ApiError } from "../utils/ApiError.js";
import { formatProduct, serialize } from "../utils/serialize.js";

export interface WishlistItemResponse {
  id: unknown;
  userId: unknown;
  productId: unknown;
  product: Record<string, unknown> | null;
  createdAt: unknown;
}

export interface AddWishlistItemInput {
  productId?: string;
  slug?: string;
}

export interface MergeWishlistResult {
  wishlist: WishlistItemResponse[];
  skippedIds: string[];
}

export class WishlistService {
  private readonly wishlistRepo: WishlistRepository;

  constructor(prisma: PrismaClient) {
    this.wishlistRepo = new WishlistRepository(prisma);
  }

  async getWishlist(userId: string): Promise<WishlistItemResponse[]> {
    const rawItems = await this.wishlistRepo.getItems(userId);
    return rawItems.map((item) => {
      const s = serialize(item) as Record<string, unknown>;
      return {
        id: s.id,
        userId: s.userId,
        productId: s.productId,
        product: formatProduct(s.product),
        createdAt: s.createdAt,
      };
    });
  }

  async addItem(userId: string, { productId, slug }: AddWishlistItemInput): Promise<WishlistItemResponse> {
    const identifier = productId || slug;
    if (!identifier) {
      throw new ApiError(404, "Product not found", "NOT_FOUND");
    }
    const product = await this.wishlistRepo.findProduct(identifier);
    if (!product) {
      throw new ApiError(404, "Product not found", "NOT_FOUND");
    }

    const item = await this.wishlistRepo.addItem(userId, product.id);
    const s = serialize(item) as Record<string, unknown>;
    return {
      id: s.id,
      userId: s.userId,
      productId: s.productId,
      product: formatProduct(s.product || product),
      createdAt: s.createdAt,
    };
  }

  async removeItem(userId: string, identifier: string): Promise<{ message: string }> {
    let resolvedProductId = identifier;
    const product = await this.wishlistRepo.findProduct(identifier);
    if (product) {
      resolvedProductId = product.id;
    }

    await this.wishlistRepo.removeItem(userId, resolvedProductId);
    return { message: "Product removed from wishlist" };
  }

  async mergeWishlist(userId: string, productIds: string[]): Promise<MergeWishlistResult> {
    const skippedIds: string[] = [];
    const validProductIds: string[] = [];

    for (const rawId of productIds) {
      const product = await this.wishlistRepo.findProduct(rawId);
      if (!product || !product.isActive) {
        skippedIds.push(rawId);
      } else {
        validProductIds.push(product.id);
      }
    }

    // Add unique valid products idempotently
    const uniqueIds = Array.from(new Set(validProductIds));
    for (const pId of uniqueIds) {
      await this.wishlistRepo.addItem(userId, pId);
    }

    const wishlist = await this.getWishlist(userId);
    return {
      wishlist,
      skippedIds,
    };
  }
}
