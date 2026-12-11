import apiClient from "./apiClient.js";
import { normalizeProductImageUrl } from "./catalogService.js";

function emitAddressesUpdated(detail = {}) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("fillcarts:addresses-updated", { detail }));
  }
}

/**
 * Normalizes backend order statuses (UPPERCASE) to UI display values and flags
 */
export const ORDER_STATUS_MAP = {
  PAYMENT_PENDING: {
    label: "Payment Pending",
    color: "#7A5A00",
    bg: "#FFF4CC",
    isOngoing: true,
    step: 0,
  },
  PLACED: {
    label: "Placed",
    color: "#7A5A00",
    bg: "#FFF4CC",
    isOngoing: true,
    step: 0,
  },
  CONFIRMED: {
    label: "Confirmed",
    color: "#7A5A00",
    bg: "#FFF4CC",
    isOngoing: true,
    step: 1,
  },
  PACKED: {
    label: "Packed",
    color: "#7A5A00",
    bg: "#FFF4CC",
    isOngoing: true,
    step: 1,
  },
  OUT_FOR_DELIVERY: {
    label: "Out for delivery",
    color: "#7A5A00",
    bg: "#FFF4CC",
    isOngoing: true,
    step: 2,
  },
  DELIVERED: {
    label: "Delivered",
    color: "#16603A",
    bg: "#E6F4EA",
    isOngoing: false,
    step: 3,
  },
  CANCELLED: {
    label: "Cancelled",
    color: "#A12121",
    bg: "#FDECEC",
    isOngoing: false,
    step: 0,
  },
};

export function mapOrderStatus(status) {
  const upper = String(status || "").toUpperCase();
  return (
    ORDER_STATUS_MAP[upper] || {
      label: status || "Processing",
      color: "#7A5A00",
      bg: "#FFF4CC",
      isOngoing: true,
      step: 0,
    }
  );
}

/**
 * Normalizes Address between backend schema and legacy frontend props
 */
export function mapAddressFromBackend(addr) {
  if (!addr) return null;
  return {
    id: addr.id,
    label: addr.label || "Home",
    name: addr.fullName || "",
    fullName: addr.fullName || "",
    phone: addr.phone || "",
    addressLine1: addr.line1 || "",
    line1: addr.line1 || "",
    addressLine2: addr.line2 || "",
    line2: addr.line2 || "",
    landmark: addr.landmark || "",
    city: addr.city || "",
    state: addr.state || "",
    pincode: addr.pincode || "",
    isDefault: Boolean(addr.isDefault),
    createdAt: addr.createdAt,
    updatedAt: addr.updatedAt,
  };
}

export function mapAddressToBackend(form) {
  return {
    label: form.label || "Home",
    fullName: (form.fullName || form.name || "").trim(),
    phone: (form.phone || "").trim(),
    line1: (form.line1 || form.addressLine1 || "").trim(),
    line2: (form.line2 || form.addressLine2 || "").trim(),
    landmark: (form.landmark || "").trim(),
    city: (form.city || "").trim(),
    state: (form.state || "").trim(),
    pincode: String(form.pincode || "").trim(),
    isDefault: Boolean(form.isDefault),
  };
}

/**
 * Normalizes backend Cart item to shape expected by cart & catalog components
 */
export function mapCartItemFromBackend(serverItem) {
  const product = serverItem.product || {};
  const resolvedStore = serverItem.store || product.store || null;
  const storeName =
    typeof resolvedStore === "string"
      ? resolvedStore
      : resolvedStore?.name || product.storeName || "";
  const storeId = serverItem.storeId || resolvedStore?.id || product.storeId || null;
  const storeSlug = resolvedStore?.slug || product.storeSlug || "";
  const categoryName =
    typeof product.categoryName === "string"
      ? product.categoryName
      : typeof product.category === "string"
      ? product.category
      : product.category?.name || "";
  return {
    id: product.id || serverItem.productId || serverItem.id,
    itemId: serverItem.id,
    productId: serverItem.productId || product.id,
    slug: product.slug || "",
    name: product.name || "",
    price: Number(product.price ?? 0),
    mrp: Number(product.mrp ?? product.oldPrice ?? product.price ?? 0),
    unit: product.unit || "1 unit",
    image: normalizeProductImageUrl(product.image || product.primaryImageUrl || ""),
    img: normalizeProductImageUrl(product.image || product.primaryImageUrl || ""),
    store: storeName,
    storeId,
    storeSlug,
    categoryName,
    quantity: serverItem.quantity || 1,
    product: resolvedStore && typeof resolvedStore === "object" ? { ...product, store: resolvedStore } : product,
  };
}

/**
 * Customer Service encapsulating all storefront authenticated interactions
 */
export const customerService = {
  // --- CART ---
  async getCart() {
    return apiClient.get("/cart");
  },

  async addCartItem({ productId, slug, storeId, storeSlug, quantity = 1 }) {
    const payload = { quantity };
    if (productId) payload.productId = productId;
    if (slug) payload.slug = slug;
    if (storeId) payload.storeId = storeId;
    if (storeSlug) payload.storeSlug = storeSlug;
    return apiClient.post("/cart/items", payload);
  },

  async updateCartItem(itemId, quantity) {
    if (quantity <= 0) {
      return apiClient.delete(`/cart/items/${itemId}`);
    }
    return apiClient.patch(`/cart/items/${itemId}`, { quantity });
  },

  async removeCartItem(itemId) {
    return apiClient.delete(`/cart/items/${itemId}`);
  },

  async clearCart() {
    return apiClient.delete("/cart");
  },

  async mergeCart(items) {
    return apiClient.post("/cart/merge", { items });
  },

  // --- COUPONS ---
  async applyCoupon(code) {
    return apiClient.post("/coupons/apply", { code: String(code).trim().toUpperCase() });
  },

  async removeCoupon() {
    return apiClient.delete("/coupons/remove");
  },

  // --- WISHLIST ---
  async getWishlist() {
    const items = await apiClient.get("/wishlist");
    return Array.isArray(items) ? items : [];
  },

  async addWishlistItem({ productId, slug }) {
    return apiClient.post("/wishlist/items", { productId, slug });
  },

  async removeWishlistItem(productIdOrSlug) {
    return apiClient.delete(`/wishlist/items/${productIdOrSlug}`);
  },

  async mergeWishlist(productIds) {
    return apiClient.post("/wishlist/merge", { productIds });
  },

  // --- ADDRESSES ---
  async getAddresses() {
    const list = await apiClient.get("/addresses");
    const arr = Array.isArray(list) ? list : list?.addresses || [];
    return arr.map(mapAddressFromBackend);
  },

  async createAddress(addressData) {
    const payload = mapAddressToBackend(addressData);
    const created = await apiClient.post("/addresses", payload);
    const mapped = mapAddressFromBackend(created);
    emitAddressesUpdated({ action: "create", address: mapped });
    return mapped;
  },

  async updateAddress(id, addressData) {
    const payload = mapAddressToBackend(addressData);
    const updated = await apiClient.patch(`/addresses/${id}`, payload);
    const mapped = mapAddressFromBackend(updated);
    emitAddressesUpdated({ action: "update", address: mapped });
    return mapped;
  },

  async deleteAddress(id) {
    const result = await apiClient.delete(`/addresses/${id}`);
    emitAddressesUpdated({ action: "delete", id });
    return result;
  },

  async setDefaultAddress(id) {
    const updated = await apiClient.patch(`/addresses/${id}/default`);
    const mapped = mapAddressFromBackend(updated);
    emitAddressesUpdated({ action: "setDefault", address: mapped });
    return mapped;
  },

  // --- PROFILE ---
  async getProfile() {
    return apiClient.get("/me/profile");
  },

  async updateProfile({ fullName, phone, avatarUrl }) {
    const payload = {};
    if (fullName !== undefined) payload.fullName = fullName.trim();
    if (phone !== undefined) payload.phone = phone.trim();
    if (avatarUrl !== undefined) payload.avatarUrl = avatarUrl.trim();
    return apiClient.patch("/me/profile", payload);
  },

  // --- ORDERS ---
  async getOrders({ status, page = 1, limit = 10 } = {}) {
    const params = { page, limit };
    if (status && status !== "All") {
      params.status = status;
    }
    return apiClient.get("/orders", { params });
  },

  async getOrderById(orderId) {
    return apiClient.get(`/orders/${orderId}`);
  },

  async trackOrder(orderId) {
    return apiClient.get(`/orders/${orderId}/track`);
  },

  async cancelOrder(orderId, reason = "Cancelled by customer") {
    return apiClient.post(`/orders/${orderId}/cancel`, { reason });
  },

  async reorder(orderId) {
    return apiClient.post(`/orders/${orderId}/reorder`);
  },

  // --- DELIVERY SLOTS ---
  async getDeliverySlots(days = 2) {
    return apiClient.get("/delivery-slots", { params: { days } });
  },

  // --- REVIEWS ---
  async getProductReviews(slugOrId, { page = 1, limit = 10, sort = "recent" } = {}) {
    return apiClient.get(`/products/${slugOrId}/reviews`, {
      params: { page, limit, sort },
    });
  },

  async createReview(slugOrId, { rating, title, comment, displayName }) {
    return apiClient.post(`/products/${slugOrId}/reviews`, {
      rating: Number(rating),
      title: title?.trim() || undefined,
      comment: comment.trim(),
      displayName: displayName?.trim() || undefined,
    });
  },

  async updateMyReview(slugOrId, { rating, title, comment, displayName }) {
    return apiClient.patch(`/products/${slugOrId}/reviews/mine`, {
      rating: rating !== undefined ? Number(rating) : undefined,
      title: title?.trim() || undefined,
      comment: comment ? comment.trim() : undefined,
      displayName: displayName?.trim() || undefined,
    });
  },

  async deleteMyReview(slugOrId) {
    return apiClient.delete(`/products/${slugOrId}/reviews/mine`);
  },

  // --- PRESCRIPTIONS ---
  async getPrescriptions() {
    return apiClient.get("/prescriptions");
  },

  async deletePrescription(id) {
    return apiClient.delete(`/prescriptions/${id}`);
  },

  async createPrescription(data) {
    return apiClient.post("/prescriptions", data);
  },

  async uploadPrescriptionFile({ file, patientName, doctorName, notes }) {
    const fileDataBase64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
      reader.onerror = () => reject(new Error("Failed to read the selected file."));
      reader.readAsDataURL(file);
    });

    const ext = (file.name.split(".").pop() || "").toLowerCase();
    return apiClient.post("/prescriptions/upload", {
      fileName: file.name,
      fileType: ext,
      fileDataBase64,
      patientName: patientName || undefined,
      doctorName: doctorName || undefined,
      notes: notes || undefined,
    });
  },

  async getPrescriptionFileBlobUrl(id) {
    const blob = await apiClient.get(`/prescriptions/${id}/file`, {
      responseType: "blob",
    });
    return URL.createObjectURL(blob);
  },
};

export default customerService;
