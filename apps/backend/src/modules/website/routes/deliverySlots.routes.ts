import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router } from "express";
import { createDeliverySlotController } from "../controllers/deliverySlot.controller.js";
import { validate } from "../middlewares/validate.js";
import { getDeliverySlotsQuerySchema } from "@fillcart/validations";

export function createDeliverySlotsRouter(deps: { prisma: PrismaClient }): Router {
  const { prisma } = deps;
  const deliverySlotsRouter = Router();
  const { getDeliverySlots } = createDeliverySlotController(prisma);

  // Public delivery slots endpoint
  deliverySlotsRouter.get("/", validate(getDeliverySlotsQuerySchema), getDeliverySlots);

  return deliverySlotsRouter;
}
