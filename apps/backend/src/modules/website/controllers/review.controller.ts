import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { NextFunction, Request, Response } from "express";
import {
  ReviewService,
  type CreateReviewPayload,
  type GetProductReviewsParams,
  type UpdateReviewPayload,
} from "../services/review.service.js";

export function createReviewController(prisma: PrismaClient) {
  const reviewService = new ReviewService(prisma);

  async function getProductReviews(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      const result = await reviewService.getProductReviews(
        String(req.params.slugOrId),
        req.query as GetProductReviewsParams
      );
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async function createReview(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      const review = await reviewService.createReview(
        String(req.params.slugOrId),
        req.customerAuth!.userId,
        req.body as CreateReviewPayload
      );
      return res.status(201).json({
        success: true,
        data: review,
      });
    } catch (err) {
      next(err);
    }
  }

  async function updateMyReview(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      const review = await reviewService.updateMyReview(
        String(req.params.slugOrId),
        req.customerAuth!.userId,
        req.body as UpdateReviewPayload
      );
      return res.status(200).json({
        success: true,
        data: review,
      });
    } catch (err) {
      next(err);
    }
  }

  async function deleteMyReview(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      const result = await reviewService.deleteMyReview(
        String(req.params.slugOrId),
        req.customerAuth!.userId
      );
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  return {
    getProductReviews,
    createReview,
    updateMyReview,
    deleteMyReview,
  };
}
