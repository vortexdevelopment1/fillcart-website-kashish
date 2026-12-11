import type { Request, Response, NextFunction } from "express";
import { UnauthorizedError } from "../../../errors/app-error.js";
import { ERROR_CODES } from "../../../constants/error-codes.js";
import type { CatalogService } from "../services/catalog.service.js";

function requireUserId(req: Request): string {
  const userId = req.customerAuth?.userId;
  if (!userId) {
    throw new UnauthorizedError("Customer authentication required", ERROR_CODES.UNAUTHORIZED);
  }
  return userId;
}

export class CatalogController {
  constructor(private readonly service: CatalogService) {}

  getHomeFeed = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.getHomeFeed();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  listCategories = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.listCategories();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  listProductsByCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = req.query.page ? Number(req.query.page) : 1;
      const limit = req.query.limit ? Number(req.query.limit) : 20;
      const data = await this.service.listProductsByCategory(String(req.params.categoryId), page, limit);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  listBrands = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.listBrands();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  listProductsByBrand = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = req.query.page ? Number(req.query.page) : 1;
      const limit = req.query.limit ? Number(req.query.limit) : 20;
      const data = await this.service.listProductsByBrand(String(req.params.brandId), page, limit);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  listProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = req.query.page ? Number(req.query.page) : 1;
      const limit = req.query.limit ? Number(req.query.limit) : 20;
      const data = await this.service.listProducts(page, limit);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  getProductById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.getProductById(String(req.params.productId));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  search = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q : "";
      const limit = req.query.limit ? Number(req.query.limit) : 20;
      const data = await this.service.search(q, limit);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  getSearchSuggestions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q : "";
      const data = await this.service.getSearchSuggestions(q);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  getStoreById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.getStoreById(String(req.params.storeId));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  getWishlist = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = requireUserId(req);
      const data = await this.service.getWishlist(userId);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  addToWishlist = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = requireUserId(req);
      const data = await this.service.addToWishlist(userId, req.body?.productId);
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  removeFromWishlist = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = requireUserId(req);
      const data = await this.service.removeFromWishlist(userId, String(req.params.productId));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };
}
