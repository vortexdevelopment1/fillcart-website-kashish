import { Router, type RequestHandler } from "express";
import { validateRequest } from "../../../middleware/validate-request.js";
import { requireVendorStore } from "../../../middleware/authenticate-vendor.js";
import {
  paginationQuerySchema,
  updateVendorProfileSchema,
  updateStoreBusinessDetailsSchema,
  bankDetailsRequestSchema,
  updateNotificationPreferencesSchema,
} from "@fillcart/validations";
import { VendorProfileController } from "../controllers/vendor-profile.controller.js";

export function createVendorProfileRouter(
  controller: VendorProfileController,
  authenticateVendor: RequestHandler
): Router {
  const router = Router();

  router.get("/profile", authenticateVendor, controller.getProfile);

  router.patch(
    "/profile",
    authenticateVendor,
    validateRequest({ body: updateVendorProfileSchema }),
    controller.updateProfile
  );

  router.get(
    "/store/business-details",
    authenticateVendor,
    requireVendorStore,
    controller.getStoreBusinessDetails
  );

  router.patch(
    "/store/business-details",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ body: updateStoreBusinessDetailsSchema }),
    controller.updateStoreBusinessDetails
  );

  router.get("/bank-accounts", authenticateVendor, controller.getBankAccounts);

  router.put(
    "/bank-accounts",
    authenticateVendor,
    validateRequest({ body: bankDetailsRequestSchema }),
    controller.upsertBankAccount
  );

  router.get(
    "/notifications",
    authenticateVendor,
    validateRequest({ query: paginationQuerySchema }),
    controller.getNotifications
  );

  router.patch(
    "/notifications/read-all",
    authenticateVendor,
    controller.markAllNotificationsRead
  );

  router.get(
    "/notifications/preferences",
    authenticateVendor,
    controller.getNotificationPreferences
  );

  router.patch(
    "/notifications/preferences",
    authenticateVendor,
    validateRequest({ body: updateNotificationPreferencesSchema }),
    controller.updateNotificationPreferences
  );

  router.get("/support/faqs", authenticateVendor, controller.getSupportFaqs);

  return router;
}
