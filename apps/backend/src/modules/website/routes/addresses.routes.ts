import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router, type RequestHandler } from "express";
import { createAddressController } from "../controllers/address.controller.js";
import { validate } from "../middlewares/validate.js";
import {
  createAddressSchema,
  updateAddressSchema,
  addressIdParamSchema,
} from "@fillcart/validations";

export function createAddressRouter(deps: { prisma: PrismaClient; authenticateCustomer: RequestHandler }): Router {
  const { prisma, authenticateCustomer } = deps;
  const addressRouter = Router();
  const { getAddresses, createAddress, updateAddress, deleteAddress, setDefaultAddress } = createAddressController(prisma);

  // All address endpoints require customer authentication
  addressRouter.use(authenticateCustomer);

  addressRouter.get("/", getAddresses);
  addressRouter.post("/", validate(createAddressSchema), createAddress);
  addressRouter.patch("/:id", validate(updateAddressSchema), updateAddress);
  addressRouter.delete("/:id", validate(addressIdParamSchema), deleteAddress);
  addressRouter.patch("/:id/default", validate(addressIdParamSchema), setDefaultAddress);

  return addressRouter;
}
