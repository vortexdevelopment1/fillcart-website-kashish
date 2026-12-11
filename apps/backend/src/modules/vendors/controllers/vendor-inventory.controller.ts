import type { Request, Response, NextFunction } from "express";
import type { StockAdjustmentType } from "../../../database/generated/client/client.js";
import { VendorInventoryService } from "../services/vendor-inventory.service.js";

export class VendorInventoryController {
  constructor(private readonly service: VendorInventoryService) {}

  public getMetrics = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.getMetrics(req.vendorAuth!.storeId!);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public listProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const q = req.query as unknown as {
        filter: "all" | "in_stock" | "low_stock";
        q?: string;
        page: number;
        limit: number;
      };
      const result = await this.service.listProducts(req.vendorAuth!.storeId!, q);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public lookupBarcode = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.lookupBarcode(
        req.vendorAuth!.storeId!,
        req.params.code as string
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public extractFromPhotos = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.extractFromPhotos(
        req.body.frontImageUrl as string,
        req.body.backImageUrl as string | undefined
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public createProduct = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.createProduct(req.vendorAuth!.storeId!, req.body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateProduct = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.updateProduct(
        req.params.productId as string,
        req.vendorAuth!.storeId!,
        req.body
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateProductStatus = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.setProductStatus(
        req.params.productId as string,
        req.vendorAuth!.storeId!,
        req.body.isAvailable as boolean
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public deleteProduct = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.deleteProduct(
        req.params.productId as string,
        req.vendorAuth!.storeId!
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public exportProducts = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const csv = await this.service.exportProductsCsv(req.vendorAuth!.storeId!);
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="products-export.csv"');
      res.status(200).send(csv);
    } catch (err) {
      next(err);
    }
  };

  public adjustStock = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.adjustStock(
        req.params.productId as string,
        req.vendorAuth!.storeId!,
        {
          adjustmentType: req.body.adjustmentType as StockAdjustmentType,
          quantity: req.body.quantity as number,
          reason: req.body.reason as string,
          expiryDate: req.body.expiryDate as string | undefined,
        }
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public bulkUpdateStock = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.bulkUpdateStock(
        req.vendorAuth!.storeId!,
        req.body.items,
        req.body.note as string | undefined
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getStockHistory = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const q = req.query as unknown as {
        period: "7d" | "30d" | "90d" | "all";
        page: number;
        limit: number;
      };
      const result = await this.service.getStockHistory(
        req.params.productId as string,
        req.vendorAuth!.storeId!,
        q
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateAlertSettings = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.updateAlertSettings(
        req.vendorAuth!.storeId!,
        req.body
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
