import { Router, type RequestHandler } from "express";
import { validateRequest } from "../../../middleware/validate-request.js";
import { requireVendorStore } from "../../../middleware/authenticate-vendor.js";
import {
  z,
  listVendorOrdersQuerySchema,
  acceptVendorOrderSchema,
  rejectVendorOrderSchema,
  updateOrderPackingSchema,
  handoverOrderSchema,
  reportVendorIssueSchema,
  canonicalUuidSchema,
} from "@fillcart/validations";
import { VendorOrdersController } from "../controllers/vendor-orders.controller.js";

const orderIdParamsSchema = z.object({ orderId: canonicalUuidSchema });

export function createVendorOrdersRouter(
  controller: VendorOrdersController,
  authenticateVendor: RequestHandler
): Router {
  const router = Router();

  router.get(
    "/orders",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ query: listVendorOrdersQuerySchema }),
    controller.listOrders
  );

  router.get(
    "/orders/:orderId",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: orderIdParamsSchema }),
    controller.getOrderDetails
  );

  router.post(
    "/orders/:orderId/accept",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: orderIdParamsSchema, body: acceptVendorOrderSchema }),
    controller.acceptOrder
  );

  router.post(
    "/orders/:orderId/reject",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: orderIdParamsSchema, body: rejectVendorOrderSchema }),
    controller.rejectOrder
  );

  router.patch(
    "/orders/:orderId/packing",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: orderIdParamsSchema, body: updateOrderPackingSchema }),
    controller.updatePacking
  );

  router.post(
    "/orders/:orderId/ready",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: orderIdParamsSchema }),
    controller.markReady
  );

  router.post(
    "/orders/:orderId/handover",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: orderIdParamsSchema, body: handoverOrderSchema }),
    controller.handoverOrder
  );

  router.get(
    "/orders/:orderId/invoice",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: orderIdParamsSchema }),
    controller.getOrderInvoice
  );

  router.post(
    "/support/issues",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ body: reportVendorIssueSchema }),
    controller.reportIssue
  );

  return router;
}
