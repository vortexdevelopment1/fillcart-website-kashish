import type { Request, Response, NextFunction } from "express";
import { VendorProfileService } from "../services/vendor-profile.service.js";

export class VendorProfileController {
  constructor(private readonly service: VendorProfileService) {}

  public getProfile = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.getProfile(req.vendorAuth!.userId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateProfile = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.updateProfile(req.vendorAuth!.userId, req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getStoreBusinessDetails = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.getStoreBusinessDetails(req.vendorAuth!.storeId!);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateStoreBusinessDetails = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.updateStoreBusinessDetails(
        req.vendorAuth!.storeId!,
        req.vendorAuth!.vendorId!,
        req.body
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getBankAccounts = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.getBankAccounts(req.vendorAuth!.userId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public upsertBankAccount = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.upsertDefaultBankAccount(
        req.vendorAuth!.userId,
        req.body
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getNotifications = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { page, limit } = req.query as unknown as { page: number; limit: number };
      const result = await this.service.getNotifications(
        req.vendorAuth!.userId,
        page,
        limit
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public markAllNotificationsRead = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.markAllNotificationsRead(req.vendorAuth!.userId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getNotificationPreferences = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.getNotificationPreferences(req.vendorAuth!.userId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateNotificationPreferences = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.updateNotificationPreferences(
        req.vendorAuth!.userId,
        req.body
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getSupportFaqs = (_req: Request, res: Response, next: NextFunction): void => {
    try {
      const result = this.service.getSupportFaqs();
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
