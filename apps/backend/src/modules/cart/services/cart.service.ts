import { BadRequestError } from "../../../errors/app-error.js";
import { ERROR_CODES } from "../../../constants/error-codes.js";
import type { CartRepository } from "../repositories/cart.repository.js";

export class CartService {
  constructor(private readonly repo: CartRepository) {}

  private computeTotals(cart: {
    id: string;
    deliveryMode: string;
    deliverySlot: string | null;
    couponCode: string | null;
    items: Array<{ id: string; productId: string; variantId: string | null; quantity: number; unitPrice: number }>;
  }) {
    const itemTotal = cart.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    const deliveryFee = cart.items.length > 0 ? 3 : 0;
    const discount = cart.couponCode ? Math.min(40, itemTotal) : 0;
    const grandTotal = Math.max(0, itemTotal - discount) + deliveryFee;

    return {
      ...cart,
      itemTotal,
      deliveryFee,
      discount,
      grandTotal,
    };
  }

  async getCart(userId: string) {
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    const cart = await this.repo.getOrCreateCart(customerId);
    return this.computeTotals(cart);
  }

  async addItem(
    userId: string,
    input: { productId: string; variantId?: string | null; quantity?: number; unitPrice: number }
  ) {
    if (!input.productId || typeof input.unitPrice !== "number") {
      throw new BadRequestError("productId and unitPrice are required", ERROR_CODES.VALIDATION_ERROR);
    }
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    const cart = await this.repo.getOrCreateCart(customerId);
    await this.repo.addItem(
      cart.id,
      input.productId,
      input.variantId ?? null,
      input.quantity ?? 1,
      input.unitPrice
    );
    const updated = await this.repo.getOrCreateCart(customerId);
    return this.computeTotals(updated);
  }

  async updateItemQuantity(userId: string, itemId: string, quantity: number) {
    if (typeof quantity !== "number" || quantity < 1) {
      throw new BadRequestError("quantity must be >= 1", ERROR_CODES.VALIDATION_ERROR);
    }
    await this.repo.updateItemQuantity(itemId, quantity);
    return this.getCart(userId);
  }

  async removeItem(userId: string, itemId: string) {
    await this.repo.removeItem(itemId);
    return this.getCart(userId);
  }

  async clearCart(userId: string) {
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    const cart = await this.repo.getOrCreateCart(customerId);
    await this.repo.clearCart(cart.id);
    return this.getCart(userId);
  }

  async setDeliverySlot(userId: string, deliveryMode: string, deliverySlot?: string | null) {
    if (!deliveryMode) {
      throw new BadRequestError("deliveryMode is required", ERROR_CODES.VALIDATION_ERROR);
    }
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    const cart = await this.repo.getOrCreateCart(customerId);
    const updated = await this.repo.updateDeliverySlot(cart.id, deliveryMode, deliverySlot);
    return this.computeTotals(updated);
  }

  async listCoupons() {
    return this.repo.listActiveCoupons();
  }

  async applyCoupon(userId: string, couponCode: string) {
    if (!couponCode) {
      throw new BadRequestError("couponCode is required", ERROR_CODES.VALIDATION_ERROR);
    }
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    const cart = await this.repo.getOrCreateCart(customerId);
    const updated = await this.repo.setCoupon(cart.id, couponCode.trim().toUpperCase());
    return this.computeTotals(updated);
  }

  async removeCoupon(userId: string) {
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    const cart = await this.repo.getOrCreateCart(customerId);
    const updated = await this.repo.setCoupon(cart.id, null);
    return this.computeTotals(updated);
  }
}
