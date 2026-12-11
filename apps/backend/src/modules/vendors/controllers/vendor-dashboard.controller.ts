import crypto from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import type { VendorOrderEventBus } from "../../../infrastructure/messaging/vendor-events.js";
import type { DashboardPeriod } from "../repositories/vendor-dashboard.repository.js";
import { VendorDashboardService } from "../services/vendor-dashboard.service.js";

export class VendorDashboardController {
  constructor(
    private readonly service: VendorDashboardService,
    private readonly eventBus: VendorOrderEventBus
  ) {}

  public getDashboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const period = (req.query.period as DashboardPeriod) || "today";
      const result = await this.service.getDashboard(
        req.vendorAuth!.vendorId!,
        req.vendorAuth!.storeId!,
        period
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateStoreStatus = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.setStoreStatus(
        req.vendorAuth!.storeId!,
        req.body.isOnline as boolean
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getPendingOrderAlerts = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.getPendingAlerts(req.vendorAuth!.storeId!);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  /**
   * Real-time Server-Sent Events (SSE) stream for incoming orders and live order status updates.
   * Immediately emits initial pending order alerts, then pushes live events + 25s heartbeats.
   */
  public streamOrders = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const storeId = req.vendorAuth!.storeId!;
      const initialAlerts = await this.service.getPendingAlerts(storeId);

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders?.();

      const connectedEvt = {
        id: crypto.randomUUID(),
        type: "connected",
        storeId,
        timestamp: new Date().toISOString(),
        data: initialAlerts,
      };
      res.write(`id: ${connectedEvt.id}\nevent: connected\ndata: ${JSON.stringify(connectedEvt)}\n\n`);

      const unsubscribe = this.eventBus.subscribe(storeId, res);
      const heartbeat = setInterval(() => {
        if (res.writableEnded) return;
        res.write(`event: heartbeat\ndata: ${JSON.stringify({ timestamp: new Date().toISOString() })}\n\n`);
      }, 25_000);

      let cleanedUp = false;
      const cleanup = () => {
        if (cleanedUp) return;
        cleanedUp = true;
        clearInterval(heartbeat);
        unsubscribe();
      };

      res.on?.("close", cleanup);
      req.on?.("close", cleanup);
    } catch (err) {
      next(err);
    }
  };
}
