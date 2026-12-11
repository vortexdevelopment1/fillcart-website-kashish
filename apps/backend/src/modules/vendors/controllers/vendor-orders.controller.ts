import type { Request, Response, NextFunction } from "express";
import { VendorOrdersService } from "../services/vendor-orders.service.js";

export class VendorOrdersController {
  constructor(private readonly service: VendorOrdersService) {}

  public listOrders = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const q = req.query as unknown as {
        status: string;
        q?: string;
        sortBy: "newest" | "oldest" | "highest_value";
        categories?: string[];
        payment?: "PAID_ONLINE" | "PAY_ON_DELIVERY";
        page: number;
        limit: number;
      };
      const result = await this.service.listOrders(req.vendorAuth!.storeId!, q);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getOrderDetails = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.getOrderDetails(
        req.params.orderId as string,
        req.vendorAuth!.storeId!
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public acceptOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.acceptOrder(
        req.params.orderId as string,
        req.vendorAuth!.storeId!,
        req.body.prepTimeMinutes as number
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public rejectOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.rejectOrder(
        req.params.orderId as string,
        req.vendorAuth!.storeId!,
        req.body.reason as string,
        req.body.note as string | undefined
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updatePacking = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.updatePacking(
        req.params.orderId as string,
        req.vendorAuth!.storeId!,
        req.body
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public markReady = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.markReadyForPickup(
        req.params.orderId as string,
        req.vendorAuth!.storeId!
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public handoverOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.handoverOrder(
        req.params.orderId as string,
        req.vendorAuth!.storeId!,
        req.vendorAuth!.vendorId!,
        req.body.otp as string
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getOrderInvoice = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.getOrderInvoice(
        req.params.orderId as string,
        req.vendorAuth!.storeId!
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public reportIssue = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.reportIssue(
        req.vendorAuth!.vendorId!,
        req.vendorAuth!.storeId!,
        req.body
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  };
}
