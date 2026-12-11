import type { Request, Response, NextFunction } from "express";
import { UnauthorizedError } from "../../../errors/app-error.js";
import { ERROR_CODES } from "../../../constants/error-codes.js";
import type { CustomerAddressService } from "../services/customer-address.service.js";

function requireUserId(req: Request): string {
  const userId = req.customerAuth?.userId;
  if (!userId) {
    throw new UnauthorizedError("Customer authentication required", ERROR_CODES.UNAUTHORIZED);
  }
  return userId;
}

export class CustomerAddressController {
  constructor(private readonly service: CustomerAddressService) {}

  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = requireUserId(req);
      const data = await this.service.listAddresses(userId);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = requireUserId(req);
      const data = await this.service.createAddress(userId, req.body ?? {});
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = requireUserId(req);
      const data = await this.service.updateAddress(userId, String(req.params.addressId), req.body ?? {});
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = requireUserId(req);
      const data = await this.service.deleteAddress(userId, String(req.params.addressId));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  setDefault = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = requireUserId(req);
      const data = await this.service.setDefaultAddress(userId, String(req.params.addressId));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  checkServiceability = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { latitude, longitude } = req.body ?? {};
      const data = await this.service.checkServiceability(latitude, longitude);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };
}
