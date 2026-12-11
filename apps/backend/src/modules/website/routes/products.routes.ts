import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router, type RequestHandler } from "express";
import { createProductController } from "../controllers/product.controller.js";
import { createReviewController } from "../controllers/review.controller.js";
import { createStockNotificationController } from "../controllers/stockNotification.controller.js";
import { rateLimit } from "../middlewares/rateLimit.js";
import { validate } from "../middlewares/validate.js";
import {
  getProductsSchema,
  getProductParamsSchema,
} from "@fillcart/validations";
import {
  getReviewsQuerySchema,
  createReviewSchema,
  updateReviewSchema,
  reviewSlugParamSchema,
} from "@fillcart/validations";
import {
  subscribeStockNotificationSchema,
  unsubscribeStockNotificationSchema,
} from "@fillcart/validations";

export function createProductRouter(deps: { prisma: PrismaClient; authenticateCustomer: RequestHandler; optionalAuthenticateCustomer: RequestHandler }): Router {
  const { prisma, authenticateCustomer, optionalAuthenticateCustomer } = deps;
  const productRouter = Router();
  const { getProducts, getProductBySlug } = createProductController(prisma);
  const { getProductReviews, createReview, updateMyReview, deleteMyReview } = createReviewController(prisma);
  const { subscribeToStockNotification, unsubscribeFromStockNotification } = createStockNotificationController(prisma);

  // Public Catalog Queries
  productRouter.get("/", validate(getProductsSchema), getProducts);

  // Reviews Endpoints
  productRouter.get("/:slugOrId/reviews", validate(getReviewsQuerySchema), getProductReviews);
  productRouter.post("/:slugOrId/reviews", authenticateCustomer, validate(createReviewSchema), createReview);
  productRouter.patch("/:slugOrId/reviews/mine", authenticateCustomer, validate(updateReviewSchema), updateMyReview);
  productRouter.delete("/:slugOrId/reviews/mine", authenticateCustomer, validate(reviewSlugParamSchema), deleteMyReview);

  // Stock Notification ("Notify Me") Endpoints
  productRouter.post(
    "/:slugOrId/notify-me",
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 15,
      message: "Too many restock notification requests. Please try again later.",
    }),
    optionalAuthenticateCustomer,
    validate(subscribeStockNotificationSchema),
    subscribeToStockNotification
  );
  productRouter.delete(
    "/:slugOrId/notify-me",
    authenticateCustomer,
    validate(unsubscribeStockNotificationSchema),
    unsubscribeFromStockNotification
  );

  // Single Product Detail
  productRouter.get("/:slug", validate(getProductParamsSchema), getProductBySlug);

  return productRouter;
}
