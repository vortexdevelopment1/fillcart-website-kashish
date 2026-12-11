import type { Request, Response, NextFunction } from "express";
import { VendorOnboardingService } from "../services/vendor-onboarding.service.js";
import type {
  VendorDocumentType,
  ShopOwnershipType,
} from "../../../database/generated/client/client.js";

export class VendorOnboardingController {
  constructor(private readonly service: VendorOnboardingService) {}

  public getCategories = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.getCategories();
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public uploadAsset = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.uploadAsset(req.vendorAuth!.userId, req.body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getOnboardingStatus = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.getOnboardingStatus(req.vendorAuth!.userId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateBusinessInfo = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.updateBusinessInfo(req.vendorAuth!.userId, req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateStoreDetails = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.updateStoreDetails(req.vendorAuth!.userId, req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public submitPan = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.submitPan(
        req.vendorAuth!.userId,
        req.body.panNumber as string
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public sendAadhaarOtp = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.sendAadhaarOtp(
        req.vendorAuth!.userId,
        req.body,
        req.ip || req.socket.remoteAddress
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public verifyAadhaarOtp = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.verifyAadhaarOtp(req.vendorAuth!.userId, req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public saveDocument = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.saveDocument(req.vendorAuth!.userId, {
        documentType: req.body.documentType as VendorDocumentType,
        ownershipType: req.body.ownershipType as ShopOwnershipType | undefined,
        fileUrl: req.body.fileUrl as string,
        fileKey: req.body.fileKey as string | undefined,
        fileName: req.body.fileName as string | undefined,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public saveBankDetails = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.saveBankDetails(req.vendorAuth!.userId, req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getSummary = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.getSummary(req.vendorAuth!.userId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public submitForVerification = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.submitForVerification(req.vendorAuth!.userId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getVerificationFixes = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.getVerificationFixes(req.vendorAuth!.userId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
