import { Router, type RequestHandler } from "express";
import { validateRequest } from "../../../middleware/validate-request.js";
import { requireVendorStore } from "../../../middleware/authenticate-vendor.js";
import {
  z,
  canonicalUuidSchema,
  listPromotionsQuerySchema,
  applicableTargetsQuerySchema,
  createOrUpdatePromotionSchema,
  updatePromotionStatusSchema,
} from "@fillcart/validations";
import { VendorPromotionsController } from "../controllers/vendor-promotions.controller.js";

const promotionIdParamsSchema = z.object({ promotionId: canonicalUuidSchema });

export function createVendorPromotionsRouter(
  controller: VendorPromotionsController,
  authenticateVendor: RequestHandler
): Router {
  const router = Router();

  router.get(
    "/promotions/summary",
    authenticateVendor,
    requireVendorStore,
    controller.getSummary
  );

  router.get(
    "/promotions/applicable-targets",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ query: applicableTargetsQuerySchema }),
    controller.getApplicableTargets
  );

  router.post(
    "/promotions/estimate-impact",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ body: createOrUpdatePromotionSchema }),
    controller.estimateImpact
  );

  router.get(
    "/promotions",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ query: listPromotionsQuerySchema }),
    controller.listPromotions
  );

  router.post(
    "/promotions",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ body: createOrUpdatePromotionSchema }),
    controller.createPromotion
  );

  router.put(
    "/promotions/:promotionId",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: promotionIdParamsSchema, body: createOrUpdatePromotionSchema }),
    controller.updatePromotion
  );

  router.patch(
    "/promotions/:promotionId/status",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: promotionIdParamsSchema, body: updatePromotionStatusSchema }),
    controller.updatePromotionStatus
  );

  router.delete(
    "/promotions/:promotionId",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: promotionIdParamsSchema }),
    controller.deletePromotion
  );

  router.get(
    "/promotions/:promotionId/performance",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: promotionIdParamsSchema }),
    controller.getPerformance
  );

  return router;
}
