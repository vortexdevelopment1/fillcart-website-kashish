import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { WebsiteStockNotification } from "../../../database/generated/client/client.js";
import { StockNotificationRepository } from "../repositories/stockNotification.repository.js";
import { ApiError } from "../utils/ApiError.js";

export interface SubscribeToRestockParams {
  slugOrId: string;
  userId?: string | null;
  email?: string | null;
  phone?: string | null;
}

export interface SubscribeToRestockResult {
  isDuplicate: boolean;
  notification: WebsiteStockNotification;
}

export interface UnsubscribeFromRestockParams {
  slugOrId: string;
  userId: string;
}

export class StockNotificationService {
  private readonly stockRepo: StockNotificationRepository;

  constructor(prisma: PrismaClient) {
    this.stockRepo = new StockNotificationRepository(prisma);
  }

  async subscribeToRestock({
    slugOrId,
    userId,
    email,
    phone,
  }: SubscribeToRestockParams): Promise<SubscribeToRestockResult> {
    const product = await this.stockRepo.findProductBySlugOrId(slugOrId);

    if (!product) {
      throw new ApiError(404, "Product not found", "PRODUCT_NOT_FOUND");
    }

    // Check if product is in stock
    const isInStock = product.inStock === true && product.countInStock > 0;
    if (isInStock) {
      throw new ApiError(409, "Product is currently in stock", "PRODUCT_IN_STOCK");
    }

    const cleanEmail = email?.trim() || null;
    const cleanPhone = phone?.trim() || null;

    // Contact requirement check for unauthenticated callers
    if (!userId && !cleanEmail && !cleanPhone) {
      throw new ApiError(
        400,
        "Email or phone number is required to subscribe for restock notifications",
        "NOTIFICATION_CONTACT_REQUIRED"
      );
    }

    // Check for existing pending subscription (idempotent duplicate prevention)
    const existing = await this.stockRepo.findPendingNotification({
      productId: product.id,
      userId,
      email: cleanEmail,
      phone: cleanPhone,
    });

    if (existing) {
      return {
        isDuplicate: true,
        notification: existing,
      };
    }

    const notification = await this.stockRepo.createNotification({
      productId: product.id,
      userId,
      email: cleanEmail,
      phone: cleanPhone,
    });

    return {
      isDuplicate: false,
      notification,
    };
  }

  async unsubscribeFromRestock({
    slugOrId,
    userId,
  }: UnsubscribeFromRestockParams): Promise<WebsiteStockNotification> {
    const product = await this.stockRepo.findProductBySlugOrId(slugOrId);

    if (!product) {
      throw new ApiError(404, "Product not found", "PRODUCT_NOT_FOUND");
    }

    const deleted = await this.stockRepo.deleteUserNotification({
      productId: product.id,
      userId,
    });

    if (!deleted) {
      throw new ApiError(
        404,
        "No active restock notification subscription found for this product",
        "NOTIFICATION_NOT_FOUND"
      );
    }

    return deleted;
  }
}
