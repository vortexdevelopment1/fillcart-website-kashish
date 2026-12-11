import { Router, type RequestHandler } from "express";
import { validateRequest } from "../../../middleware/validate-request.js";
import { requireVendorStore } from "../../../middleware/authenticate-vendor.js";
import {
  z,
  canonicalUuidSchema,
  analyticsDateRangeQuerySchema,
  analyticsPagedQuerySchema,
} from "@fillcart/validations";
import { VendorAnalyticsController } from "../controllers/vendor-analytics.controller.js";

const productIdParamsSchema = z.object({ productId: canonicalUuidSchema });

export function createVendorAnalyticsRouter(
  controller: VendorAnalyticsController,
  authenticateVendor: RequestHandler
): Router {
  const router = Router();

  router.get(
    "/analytics/sales/overview",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ query: analyticsDateRangeQuerySchema }),
    controller.getSalesOverview
  );

  router.get(
    "/analytics/sales/products",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ query: analyticsPagedQuerySchema }),
    controller.getSalesProducts
  );

  router.get(
    "/analytics/sales/orders",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ query: analyticsPagedQuerySchema }),
    controller.getSalesOrders
  );

  router.get(
    "/analytics/revenue",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ query: analyticsDateRangeQuerySchema }),
    controller.getRevenueAnalytics
  );

  router.get(
    "/analytics/products/:productId/insights",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: productIdParamsSchema, query: analyticsDateRangeQuerySchema }),
    controller.getProductInsights
  );

  router.get(
    "/analytics/products/:productId/stock-movement",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: productIdParamsSchema, query: analyticsDateRangeQuerySchema }),
    controller.getProductStockMovement
  );

  router.get(
    "/analytics/products/:productId/order-distribution",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: productIdParamsSchema, query: analyticsDateRangeQuerySchema }),
    controller.getProductOrderDistribution
  );

  router.get(
    "/analytics/products/:productId/customer-demand",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: productIdParamsSchema, query: analyticsDateRangeQuerySchema }),
    controller.getProductCustomerDemand
  );

  return router;
}
