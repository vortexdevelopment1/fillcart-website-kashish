import type { Request, Response, NextFunction } from "express";
import type { AnalyticsDateRange } from "../repositories/vendor-analytics.repository.js";
import { VendorAnalyticsService } from "../services/vendor-analytics.service.js";

export class VendorAnalyticsController {
  constructor(private readonly service: VendorAnalyticsService) {}

  public getSalesOverview = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const q = req.query as unknown as {
        dateRange: AnalyticsDateRange;
        metric: "revenue" | "orders";
      };
      const result = await this.service.getSalesOverview(
        req.vendorAuth!.storeId!,
        q.dateRange,
        q.metric
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getSalesProducts = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const q = req.query as unknown as {
        dateRange: AnalyticsDateRange;
        page: number;
        limit: number;
      };
      const result = await this.service.getSalesProducts(
        req.vendorAuth!.storeId!,
        q.dateRange,
        q.page,
        q.limit
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getSalesOrders = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const q = req.query as unknown as {
        dateRange: AnalyticsDateRange;
        page: number;
        limit: number;
      };
      const result = await this.service.getSalesOrders(
        req.vendorAuth!.storeId!,
        q.dateRange,
        q.page,
        q.limit
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getRevenueAnalytics = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dateRange = (req.query.dateRange as AnalyticsDateRange) || "last_7_days";
      const result = await this.service.getRevenueAnalytics(
        req.vendorAuth!.vendorId!,
        req.vendorAuth!.storeId!,
        dateRange
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getProductInsights = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dateRange = (req.query.dateRange as AnalyticsDateRange) || "last_7_days";
      const result = await this.service.getProductInsights(
        req.params.productId as string,
        req.vendorAuth!.storeId!,
        dateRange
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getProductStockMovement = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dateRange = (req.query.dateRange as AnalyticsDateRange) || "last_7_days";
      const result = await this.service.getProductStockMovement(
        req.params.productId as string,
        req.vendorAuth!.storeId!,
        dateRange
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getProductOrderDistribution = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dateRange = (req.query.dateRange as AnalyticsDateRange) || "last_7_days";
      const result = await this.service.getProductOrderDistribution(
        req.params.productId as string,
        req.vendorAuth!.storeId!,
        dateRange
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getProductCustomerDemand = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dateRange = (req.query.dateRange as AnalyticsDateRange) || "last_7_days";
      const result = await this.service.getProductCustomerDemand(
        req.params.productId as string,
        req.vendorAuth!.storeId!,
        dateRange
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
