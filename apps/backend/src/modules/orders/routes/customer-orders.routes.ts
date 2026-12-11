import { Router, type RequestHandler } from "express";
import type { CustomerOrdersController } from "../controllers/customer-orders.controller.js";

export function createCustomerOrdersRouter(
  controller: CustomerOrdersController,
  authenticateCustomer: RequestHandler
): Router {
  const router = Router();

  // Public content endpoints
  router.get("/content/faqs", controller.getFaqs);
  router.get("/content/about", controller.getAbout);
  router.get("/content/privacy-policy", controller.getPrivacyPolicy);
  router.get("/content/terms", controller.getTerms);

  // Authenticated orders, payments, subscriptions, notifications
  router.use("/orders", authenticateCustomer);
  router.post("/orders", controller.placeOrder);
  router.get("/orders", controller.listOrders);
  router.get("/orders/:orderId", controller.getOrder);
  router.get("/orders/:orderId/tracking", controller.getTracking);
  router.post("/orders/:orderId/cancel", controller.cancelOrder);
  router.post("/orders/:orderId/reorder", controller.reorder);
  router.post("/orders/:orderId/refund", controller.requestRefund);
  router.post("/orders/:orderId/review", controller.submitReview);

  router.use("/payments", authenticateCustomer);
  router.get("/payments/methods", controller.listPaymentMethods);
  router.post("/payments/initiate", controller.initiatePayment);
  router.post("/payments/verify", controller.verifyPayment);

  router.use("/subscriptions", authenticateCustomer);
  router.post("/subscriptions", controller.createSubscription);
  router.get("/subscriptions", controller.listSubscriptions);
  router.get("/subscriptions/:subscriptionId", controller.getSubscription);
  router.patch("/subscriptions/:subscriptionId", controller.updateSubscription);
  router.post("/subscriptions/:subscriptionId/cancel", controller.cancelSubscription);

  router.use("/notifications", authenticateCustomer);
  router.get("/notifications", controller.listNotifications);
  router.patch("/notifications/:notificationId/read", controller.markNotificationRead);
  router.post("/notifications/device-token", controller.registerDeviceToken);

  return router;
}
