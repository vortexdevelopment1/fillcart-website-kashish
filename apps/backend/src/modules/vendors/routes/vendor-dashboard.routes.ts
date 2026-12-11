import { Router, type RequestHandler } from "express";
import { validateRequest } from "../../../middleware/validate-request.js";
import { requireVendorStore } from "../../../middleware/authenticate-vendor.js";
import { dashboardQuerySchema, updateStoreStatusRequestSchema } from "@fillcart/validations";
import { VendorDashboardController } from "../controllers/vendor-dashboard.controller.js";

export function createVendorDashboardRouter(
  controller: VendorDashboardController,
  authenticateVendor: RequestHandler,
  authenticateVendorStream: RequestHandler
): Router {
  const router = Router();

  router.get(
    "/dashboard",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ query: dashboardQuerySchema }),
    controller.getDashboard
  );

  router.patch(
    "/store/status",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ body: updateStoreStatusRequestSchema }),
    controller.updateStoreStatus
  );

  router.get(
    "/orders/pending-alerts",
    authenticateVendor,
    requireVendorStore,
    controller.getPendingOrderAlerts
  );

  router.get(
    "/orders/stream",
    authenticateVendorStream,
    requireVendorStore,
    controller.streamOrders
  );

  return router;
}
