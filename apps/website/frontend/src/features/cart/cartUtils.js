import { getProductImage } from "../../lib/utils/productImages.js";

export const FALLBACK_CART_IMAGE =
  "https://res.cloudinary.com/l44x18ko/image/upload/v1795688069/fillcart/products/product-bread.png";

/**
 * Formats a numeric rupee amount cleanly without trailing .00 on integers.
 */
export function formatRupees(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return "0";
  const rounded = Math.round(num * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

/**
 * Computes integer discount percentage when MRP exceeds selling price.
 */
export function computeDiscountPct(price, mrp) {
  const sell = Number(price || 0);
  const list = Number(mrp || 0);
  if (list <= sell || sell < 0 || list <= 0) return 0;
  return Math.round(((list - sell) / list) * 100);
}

/**
 * Resolves the best display image URL for a cart or recommendation product.
 */
export function resolveProductImage(item) {
  const candidate = item?.image || item?.img || item?.primaryImageUrl || "";
  if (typeof candidate === "string" && candidate.startsWith("http")) {
    return candidate;
  }
  const byName = getProductImage(item?.name || "");
  return byName || FALLBACK_CART_IMAGE;
}

/**
 * Extracts real store label for grouping items by store.
 */
export function resolveStoreName(item) {
  if (!item) return "FillCarts Store";
  if (typeof item.store === "string" && item.store.trim()) return item.store.trim();
  if (item.store?.name) return String(item.store.name).trim();
  if (item.storeName) return String(item.storeName).trim();
  if (typeof item.product?.store === "string" && item.product.store.trim()) {
    return item.product.store.trim();
  }
  if (item.product?.store?.name) return String(item.product.store.name).trim();
  if (item.product?.storeName) return String(item.product.storeName).trim();
  return "FillCarts Store";
}

/**
 * Groups cart items by store while preserving first-seen store order.
 */
export function groupCartByStore(cart = []) {
  const groupsMap = new Map();
  for (const item of cart) {
    if (!item) continue;
    const storeName = resolveStoreName(item);
    const key = storeName.toLowerCase();
    if (!groupsMap.has(key)) {
      groupsMap.set(key, { key, storeName, items: [] });
    }
    groupsMap.get(key).items.push(item);
  }
  return Array.from(groupsMap.values());
}
