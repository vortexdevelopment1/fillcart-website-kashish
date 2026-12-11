import type { PrismaClient } from "../../../database/generated/client/client.js";
import { CartRepository, type CartProduct, type CartWithItems } from "../repositories/cart.repository.js";
import { CouponRepository } from "../repositories/coupon.repository.js";
import type { AddCartItemInput, MergeCartInput } from "@fillcart/validations";
import { ORDER_CONFIG } from "../config/orderConfig.js";
import { ApiError } from "../utils/ApiError.js";
import { formatProduct, serialize } from "../utils/serialize.js";

export type AddCartItemPayload = AddCartItemInput["body"];
export type MergeCartItemPayload = MergeCartInput["body"]["items"][number];

export interface FormattedCartItem {
  id: unknown;
  productId: unknown;
  storeId: unknown;
  store: unknown;
  quantity: number;
  product: Record<string, unknown> | null;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface AppliedCouponSummary {
  code: string;
  description: string | null;
  discountType: string;
  discountValue: number;
  maxDiscount: number | null;
}

export interface CartResponse {
  id: unknown;
  userId: unknown;
  items: FormattedCartItem[];
  subtotal: number;
  totalItems: number;
  appliedCouponCode: string | null;
  discount: number;
  deliveryFee: number;
  tax: number;
  total: number;
  appliedCoupon: AppliedCouponSummary | null;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ClearCartResponse extends CartResponse {
  message: string;
}

export class CartService {
  private readonly cartRepo: CartRepository;
  private readonly couponRepo: CouponRepository;

  constructor(prisma: PrismaClient) {
    this.cartRepo = new CartRepository(prisma);
    this.couponRepo = new CouponRepository(prisma);
  }

  async formatCartResponse(cart: CartWithItems, _userId?: string): Promise<CartResponse> {
    const rawCart = serialize(cart) as Record<string, unknown>;
    const rawItems = Array.isArray(rawCart.items)
      ? (rawCart.items as Array<Record<string, unknown>>)
      : [];

    const items: FormattedCartItem[] = rawItems.map((item) => {
      const formattedProduct = formatProduct(item.product);
      const resolvedStore =
        (item.store as Record<string, unknown> | null | undefined) ||
        (formattedProduct?.store as Record<string, unknown> | null | undefined) ||
        null;
      if (formattedProduct && resolvedStore) {
        formattedProduct.store = resolvedStore;
        formattedProduct.storeId = resolvedStore.id;
        formattedProduct.storeName = resolvedStore.name;
        formattedProduct.storeSlug = resolvedStore.slug;
      }
      return {
        id: item.id,
        productId: item.productId,
        storeId: item.storeId || resolvedStore?.id || null,
        store: resolvedStore,
        quantity: Number(item.quantity ?? 0),
        product: formattedProduct,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      };
    });

    let subtotal = 0;
    let totalItems = 0;

    for (const it of items) {
      const price = Number(it.product?.price || 0);
      subtotal += price * it.quantity;
      totalItems += it.quantity;
    }

    subtotal = Math.round(subtotal * 100) / 100;

    let discount = 0;
    let appliedCoupon: AppliedCouponSummary | null = null;
    let appliedCouponCode = (rawCart.appliedCouponCode as string | null | undefined) || null;
    const cartId = String(rawCart.id);

    if (appliedCouponCode && subtotal > 0) {
      const coupon = await this.couponRepo.findByCode(appliedCouponCode);
      if (coupon && coupon.isActive) {
        const now = new Date();
        const isNotExpired = !coupon.expiresAt || new Date(coupon.expiresAt) > now;
        const isStarted = !coupon.startsAt || new Date(coupon.startsAt) <= now;
        const meetsMinOrder = subtotal >= Number(coupon.minOrderValue || 0);

        if (isNotExpired && isStarted && meetsMinOrder) {
          if (coupon.discountType === "PERCENT") {
            const rawDiscount = Math.round(subtotal * (Number(coupon.discountValue) / 100) * 100) / 100;
            discount = coupon.maxDiscount
              ? Math.min(rawDiscount, Number(coupon.maxDiscount))
              : rawDiscount;
          } else {
            discount = Math.min(subtotal, Number(coupon.discountValue));
          }
          discount = Math.round(discount * 100) / 100;
          appliedCoupon = {
            code: coupon.code,
            description: coupon.description,
            discountType: coupon.discountType,
            discountValue: Number(coupon.discountValue),
            maxDiscount: coupon.maxDiscount ? Number(coupon.maxDiscount) : null,
          };
        } else {
          // Coupon is no longer eligible (e.g. items removed or expired)
          appliedCouponCode = null;
          await this.cartRepo.updateAppliedCoupon(cartId, null);
        }
      } else {
        appliedCouponCode = null;
        await this.cartRepo.updateAppliedCoupon(cartId, null);
      }
    } else if (appliedCouponCode && subtotal === 0) {
      appliedCouponCode = null;
      await this.cartRepo.updateAppliedCoupon(cartId, null);
    }

    const deliveryFee =
      subtotal === 0
        ? 0
        : subtotal >= ORDER_CONFIG.FREE_DELIVERY_ABOVE
        ? 0
        : ORDER_CONFIG.DELIVERY_FEE;

    const tax = subtotal === 0 ? 0 : ORDER_CONFIG.TAX;
    const total = Math.max(0, Math.round((subtotal - discount + deliveryFee + tax) * 100) / 100);

    return {
      id: rawCart.id,
      userId: rawCart.userId,
      items,
      subtotal,
      totalItems,
      appliedCouponCode,
      discount,
      deliveryFee,
      tax,
      total,
      appliedCoupon,
      createdAt: rawCart.createdAt,
      updatedAt: rawCart.updatedAt,
    };
  }

  async getCart(userId: string): Promise<CartResponse> {
    const cart = (await this.cartRepo.getOrCreateCart(userId))!;
    return this.formatCartResponse(cart, userId);
  }

  async resolveItemStoreId(
    product: Pick<CartProduct, "storeId"> | null | undefined,
    storeId?: string | null,
    storeSlug?: string | null
  ): Promise<string | null> {
    const storeIdentifier = storeId || storeSlug;
    if (storeIdentifier) {
      const explicitStore = await this.cartRepo.findStore(storeIdentifier);
      if (explicitStore) return explicitStore.id;
    }
    return product?.storeId || null;
  }

  async addItem(
    userId: string,
    { productId, slug, storeId, storeSlug, quantity = 1 }: AddCartItemPayload
  ): Promise<CartResponse> {
    const identifier = productId || slug;
    if (!identifier) {
      throw new ApiError(404, "Product not found", "NOT_FOUND");
    }
    const product = await this.cartRepo.findProduct(identifier);
    if (!product) {
      throw new ApiError(404, "Product not found", "NOT_FOUND");
    }

    const resolvedStoreId = await this.resolveItemStoreId(product, storeId, storeSlug);
    const cart = (await this.cartRepo.getOrCreateCart(userId))!;
    await this.cartRepo.addItem(cart.id, product.id, quantity, resolvedStoreId);

    return this.getCart(userId);
  }

  async updateItem(userId: string, itemId: string, quantity: number): Promise<CartResponse> {
    const cart = (await this.cartRepo.getOrCreateCart(userId))!;
    const item = (cart.items || []).find((i) => i.id === itemId);
    if (!item) {
      throw new ApiError(404, "Cart item not found in your cart", "NOT_FOUND");
    }

    await this.cartRepo.updateItemQuantity(itemId, cart.id, quantity);
    return this.getCart(userId);
  }

  async removeItem(userId: string, itemId: string): Promise<CartResponse> {
    const cart = (await this.cartRepo.getOrCreateCart(userId))!;
    const item = (cart.items || []).find((i) => i.id === itemId);
    if (!item) {
      throw new ApiError(404, "Cart item not found in your cart", "NOT_FOUND");
    }

    await this.cartRepo.removeItem(itemId, cart.id);
    return this.getCart(userId);
  }

  async clearCart(userId: string): Promise<ClearCartResponse> {
    const cart = (await this.cartRepo.getOrCreateCart(userId))!;
    await this.cartRepo.clearCart(cart.id);
    const emptyCart = await this.getCart(userId);
    return { ...emptyCart, message: "Cart cleared successfully" };
  }

  async mergeCart(userId: string, items: MergeCartItemPayload[]): Promise<CartResponse> {
    const cart = (await this.cartRepo.getOrCreateCart(userId))!;

    // Deduplicate incoming items by resolved (product.id, resolvedStoreId) keeping max quantity
    const desiredByKey = new Map<
      string,
      { productId: string; storeId: string | null; quantity: number }
    >();
    for (const it of items) {
      let product: CartProduct | null = null;
      if (it.productId) {
        product = await this.cartRepo.findProduct(it.productId);
      }
      if (!product && it.slug) {
        product = await this.cartRepo.findProduct(it.slug);
      }
      if (!product) continue;

      const resolvedStoreId = await this.resolveItemStoreId(product, it.storeId, it.storeSlug);
      const qty = Math.min(20, Math.max(1, it.quantity || 1));
      const key = `${product.id}::${resolvedStoreId || ""}`;
      const prev = desiredByKey.get(key);
      desiredByKey.set(key, {
        productId: product.id,
        storeId: resolvedStoreId,
        quantity: prev ? Math.max(prev.quantity, qty) : qty,
      });
    }

    for (const entry of desiredByKey.values()) {
      await this.cartRepo.mergeItem(cart.id, entry.productId, entry.quantity, entry.storeId);
    }

    return this.getCart(userId);
  }
}
