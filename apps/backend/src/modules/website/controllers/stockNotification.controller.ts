import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { StockNotificationService } from "../services/stockNotification.service.js";
import type {
  SubscribeStockNotificationInput,
  UnsubscribeStockNotificationInput,
} from "@fillcart/validations";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createStockNotificationController(prisma: PrismaClient) {
  const stockNotificationService = new StockNotificationService(prisma);

  const subscribeToStockNotification = asyncHandler(async (req: Request, res: Response) => {
    const { params, body } = req.validated as SubscribeStockNotificationInput;
    const { slugOrId } = params;
    const { email, phone } = body || {};
    const userId = req.customerAuth?.userId || null;

    const result = await stockNotificationService.subscribeToRestock({
      slugOrId,
      userId,
      email,
      phone,
    });

    if (result.isDuplicate) {
      return res.status(200).json({
        success: true,
        message: "Already subscribed for restock notifications",
        data: result.notification,
      });
    }

    return res.status(201).json({
      success: true,
      message: "Subscribed for restock notifications successfully",
      data: result.notification,
    });
  });

  const unsubscribeFromStockNotification = asyncHandler(async (req: Request, res: Response) => {
    const { params } = req.validated as UnsubscribeStockNotificationInput;
    const { slugOrId } = params;
    const userId = req.customerAuth!.userId;

    await stockNotificationService.unsubscribeFromRestock({
      slugOrId,
      userId,
    });

    res.json({
      success: true,
      message: "Restock notification subscription removed successfully",
    });
  });

  return {
    subscribeToStockNotification,
    unsubscribeFromStockNotification,
  };
}
