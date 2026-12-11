import type { Request, Response, NextFunction } from "express";
import type { PromotionListFilterStatus } from "../repositories/vendor-promotions.repository.js";
import {
  VendorPromotionsService,
  type PromotionInput,
} from "../services/vendor-promotions.service.js";

export class VendorPromotionsController {
  constructor(private readonly service: VendorPromotionsService) {}

  public getSummary = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.getSummary(req.vendorAuth!.storeId!);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public listPromotions = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const q = req.query as unknown as {
        status: PromotionListFilterStatus;
        page: number;
        limit: number;
      };
      const result = await this.service.listPromotions(req.vendorAuth!.storeId!, q);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getApplicableTargets = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const q = req.query as unknown as {
        type: "categories" | "products";
        search?: string;
      };
      const result = await this.service.getApplicableTargets(req.vendorAuth!.storeId!, q);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public estimateImpact = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.estimateImpact(
        req.vendorAuth!.storeId!,
        req.body as PromotionInput
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public createPromotion = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.createPromotion(
        req.vendorAuth!.storeId!,
        req.body as PromotionInput
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updatePromotion = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.updatePromotion(
        req.vendorAuth!.storeId!,
        req.params.promotionId as string,
        req.body as PromotionInput
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updatePromotionStatus = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { status } = req.body as { status: "ACTIVE" | "PAUSED" };
      const result = await this.service.updatePromotionStatus(
        req.vendorAuth!.storeId!,
        req.params.promotionId as string,
        status
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public deletePromotion = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.deletePromotion(
        req.vendorAuth!.storeId!,
        req.params.promotionId as string
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getPerformance = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.getPromotionPerformance(
        req.vendorAuth!.storeId!,
        req.params.promotionId as string
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
