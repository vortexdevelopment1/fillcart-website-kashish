import { BadRequestError, NotFoundError } from "../../../errors/app-error.js";
import { ERROR_CODES } from "../../../constants/error-codes.js";
import type { CustomerOrdersRepository } from "../repositories/customer-orders.repository.js";

export class CustomerOrdersService {
  constructor(private readonly repo: CustomerOrdersRepository) {}

  async placeOrder(userId: string, input: { addressId?: string; paymentMethod?: string }) {
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    return this.repo.createOrderFromCart(customerId, input);
  }

  async listOrders(userId: string) {
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    return this.repo.listOrders(customerId);
  }

  async getOrder(userId: string, orderId: string) {
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    const order = await this.repo.getOrderById(orderId, customerId);
    if (!order) throw new NotFoundError("Order not found", ERROR_CODES.NOT_FOUND);
    return order;
  }

  async getOrderTracking(userId: string, orderId: string) {
    const order = await this.getOrder(userId, orderId);
    return {
      orderId: order.id,
      status: order.status,
      etaMinutes: order.status === "DELIVERED" ? 0 : 18,
      rider: order.status === "OUT_FOR_DELIVERY" ? { name: "Rider", phone: "+919999999999" } : null,
      updatedAt: order.updatedAt,
    };
  }

  async cancelOrder(userId: string, orderId: string) {
    await this.getOrder(userId, orderId);
    return this.repo.cancelOrder(orderId);
  }

  async reorder(userId: string, orderId: string) {
    const order = await this.getOrder(userId, orderId);
    return { reorderedFrom: order.id, itemsCount: order.items.length };
  }

  async requestRefund(userId: string, orderId: string, reason: string) {
    if (!reason) throw new BadRequestError("reason is required", ERROR_CODES.VALIDATION_ERROR);
    const order = await this.getOrder(userId, orderId);
    return this.repo.createRefund(order.id, order.grandTotal, reason);
  }

  async submitReview(userId: string, orderId: string, rating: number, comment?: string) {
    if (typeof rating !== "number" || rating < 1 || rating > 5) {
      throw new BadRequestError("rating must be between 1 and 5", ERROR_CODES.VALIDATION_ERROR);
    }
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    await this.getOrder(userId, orderId);
    return this.repo.createReview(orderId, customerId, rating, comment);
  }

  listPaymentMethods() {
    return [
      { id: "PHONEPE_UPI", label: "PhonePe UPI", type: "UPI" },
      { id: "GPAY_UPI", label: "Google Pay UPI", type: "UPI" },
      { id: "CARD", label: "Credit / Debit Card", type: "CARD" },
      { id: "COD", label: "Cash on Delivery", type: "COD" },
    ];
  }

  async initiatePayment(orderId: string, method: string, amount: number) {
    if (!orderId || !method || typeof amount !== "number") {
      throw new BadRequestError("orderId, method, and amount are required", ERROR_CODES.VALIDATION_ERROR);
    }
    return this.repo.initiatePayment(orderId, method, amount);
  }

  async verifyPayment(paymentId: string, status: string, gatewayRef?: string) {
    if (!paymentId || !status) {
      throw new BadRequestError("paymentId and status are required", ERROR_CODES.VALIDATION_ERROR);
    }
    return this.repo.verifyPayment(paymentId, status, gatewayRef);
  }

  async createSubscription(
    userId: string,
    input: {
      productId: string;
      variantId?: string | null;
      quantity?: number;
      weekdays: string[];
      paymentMethod?: string;
    }
  ) {
    if (!input.productId || !Array.isArray(input.weekdays) || input.weekdays.length === 0) {
      throw new BadRequestError("productId and weekdays are required", ERROR_CODES.VALIDATION_ERROR);
    }
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    return this.repo.createSubscription(customerId, input);
  }

  async listSubscriptions(userId: string) {
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    return this.repo.listSubscriptions(customerId);
  }

  async getSubscription(userId: string, subscriptionId: string) {
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    const sub = await this.repo.getSubscriptionById(subscriptionId, customerId);
    if (!sub) throw new NotFoundError("Subscription not found", ERROR_CODES.NOT_FOUND);
    return sub;
  }

  async updateSubscription(
    userId: string,
    subscriptionId: string,
    data: { status?: string; weekdays?: string[]; quantity?: number }
  ) {
    await this.getSubscription(userId, subscriptionId);
    return this.repo.updateSubscription(subscriptionId, data);
  }

  async cancelSubscription(userId: string, subscriptionId: string) {
    await this.getSubscription(userId, subscriptionId);
    return this.repo.updateSubscription(subscriptionId, { status: "CANCELLED" });
  }

  async listNotifications(userId: string) {
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    return this.repo.listNotifications(customerId);
  }

  async markNotificationRead(userId: string, notificationId: string) {
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    await this.repo.markNotificationRead(notificationId, customerId);
    return { read: true };
  }

  registerDeviceToken(userId: string, token: string) {
    if (!token) throw new BadRequestError("token is required", ERROR_CODES.VALIDATION_ERROR);
    return { userId, registered: true };
  }

  getContent(type: "faqs" | "about" | "privacy-policy" | "terms") {
    const map = {
      faqs: [{ q: "How fast is delivery?", a: "15-30 minutes for nearby stores." }],
      about: { name: "Fillcart", version: "1.0.0" },
      "privacy-policy": { title: "Privacy Policy", updatedAt: "2026-01-01" },
      terms: { title: "Terms of Service", updatedAt: "2026-01-01" },
    };
    return map[type];
  }
}
