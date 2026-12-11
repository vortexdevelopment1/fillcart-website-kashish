import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { DeliverySlotService } from "../services/deliverySlot.service.js";
import type { GetDeliverySlotsQueryInput } from "@fillcart/validations";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createDeliverySlotController(prisma: PrismaClient) {
  const deliverySlotService = new DeliverySlotService();

  const getDeliverySlots = asyncHandler(async (req: Request, res: Response) => {
    const validated = req.validated as GetDeliverySlotsQueryInput | undefined;
    const days = validated?.query?.days ?? 2;
    const slots = await deliverySlotService.getDeliverySlots({ days });

    res.json({
      success: true,
      data: slots,
    });
  });

  return {
    getDeliverySlots,
  };
}
