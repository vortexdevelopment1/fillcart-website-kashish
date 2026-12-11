import { Router, type RequestHandler } from "express";
import { validateRequest } from "../../../middleware/validate-request.js";
import { requireVendorStore } from "../../../middleware/authenticate-vendor.js";
import {
  z,
  canonicalUuidSchema,
  listVendorProductsQuerySchema,
  createOrUpdateProductSchema,
  updateProductStatusSchema,
  adjustProductStockSchema,
  bulkStockUpdateSchema,
  stockHistoryQuerySchema,
  updateInventoryAlertSettingsSchema,
} from "@fillcart/validations";
import { VendorInventoryController } from "../controllers/vendor-inventory.controller.js";

const productIdParamsSchema = z.object({ productId: canonicalUuidSchema });
const barcodeParamsSchema = z.object({ code: z.string().trim().min(1).max(64) });
const extractPhotosSchema = z.object({
  frontImageUrl: z.string().url(),
  backImageUrl: z.string().url().optional(),
});

export function createVendorInventoryRouter(
  controller: VendorInventoryController,
  authenticateVendor: RequestHandler
): Router {
  const router = Router();

  router.get(
    "/inventory/metrics",
    authenticateVendor,
    requireVendorStore,
    controller.getMetrics
  );

  router.get(
    "/products",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ query: listVendorProductsQuerySchema }),
    controller.listProducts
  );

  router.get(
    "/products/export",
    authenticateVendor,
    requireVendorStore,
    controller.exportProducts
  );

  router.get(
    "/products/barcode/:code",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: barcodeParamsSchema }),
    controller.lookupBarcode
  );

  router.post(
    "/products/extract-from-photos",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ body: extractPhotosSchema }),
    controller.extractFromPhotos
  );

  router.post(
    "/products",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ body: createOrUpdateProductSchema }),
    controller.createProduct
  );

  router.put(
    "/products/:productId",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: productIdParamsSchema, body: createOrUpdateProductSchema }),
    controller.updateProduct
  );

  router.patch(
    "/products/:productId/status",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: productIdParamsSchema, body: updateProductStatusSchema }),
    controller.updateProductStatus
  );

  router.delete(
    "/products/:productId",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: productIdParamsSchema }),
    controller.deleteProduct
  );

  router.post(
    "/products/:productId/stock",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: productIdParamsSchema, body: adjustProductStockSchema }),
    controller.adjustStock
  );

  router.post(
    "/inventory/bulk-stock",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ body: bulkStockUpdateSchema }),
    controller.bulkUpdateStock
  );

  router.get(
    "/products/:productId/stock-history",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: productIdParamsSchema, query: stockHistoryQuerySchema }),
    controller.getStockHistory
  );

  router.put(
    "/inventory/alert-settings",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ body: updateInventoryAlertSettingsSchema }),
    controller.updateAlertSettings
  );

  return router;
}
