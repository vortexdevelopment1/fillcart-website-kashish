import { Router, type RequestHandler } from "express";
import type { CustomerAddressController } from "../controllers/customer-address.controller.js";

export function createCustomerAddressRouter(
  controller: CustomerAddressController,
  authenticateCustomer: RequestHandler
): Router {
  const router = Router();

  router.post("/location/serviceability", controller.checkServiceability);

  router.use("/addresses", authenticateCustomer);
  router.get("/addresses", controller.list);
  router.post("/addresses", controller.create);
  router.patch("/addresses/:addressId", controller.update);
  router.delete("/addresses/:addressId", controller.remove);
  router.patch("/addresses/:addressId/default", controller.setDefault);

  return router;
}
