import { Router, type RequestHandler } from "express";
import type { CustomerProfileController } from "../controllers/customer-profile.controller.js";

export function createCustomerProfileRouter(
  controller: CustomerProfileController,
  authenticateCustomer: RequestHandler
): Router {
  const router = Router();

  router.use(authenticateCustomer);

  router.get("/me", controller.getProfile);
  router.patch("/me", controller.updateProfile);
  router.delete("/me", controller.deactivateAccount);
  router.get("/me/settings", controller.getSettings);
  router.patch("/me/settings", controller.updateSettings);

  return router;
}
