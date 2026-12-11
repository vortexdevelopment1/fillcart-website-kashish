import type { Request, Response, NextFunction } from "express";
import { UnauthorizedError } from "../../../errors/app-error.js";
import { ERROR_CODES } from "../../../constants/error-codes.js";
import type { CustomerProfileService } from "../services/customer-profile.service.js";

function requireUserId(req: Request): string {
  const userId = req.customerAuth?.userId;
  if (!userId) {
    throw new UnauthorizedError("Customer authentication required", ERROR_CODES.UNAUTHORIZED);
  }
  return userId;
}

export class CustomerProfileController {
  constructor(private readonly service: CustomerProfileService) {}

  getProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = requireUserId(req);
      const data = await this.service.getProfile(userId);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  updateProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = requireUserId(req);
      const data = await this.service.updateProfile(userId, req.body ?? {});
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  deactivateAccount = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = requireUserId(req);
      const data = await this.service.deactivateAccount(userId);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  getSettings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = requireUserId(req);
      const data = await this.service.getSettings(userId);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  updateSettings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = requireUserId(req);
      const data = await this.service.updateSettings(userId, req.body ?? {});
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };
}
