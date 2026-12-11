import { Router, type RequestHandler } from "express";
import type { PrismaClient } from "../../../database/generated/client/client.js";
import { websiteErrorHandler } from "../middlewares/errorHandler.js";
import { createHealthRouter } from "./health.routes.js";
import { createHomeRouter } from "./home.routes.js";
import { createCategoryRouter } from "./categories.routes.js";
import { createStoreRouter } from "./stores.routes.js";
import { createProductRouter } from "./products.routes.js";
import { createOfferRouter } from "./offers.routes.js";
import { createContactRouter } from "./contact.routes.js";
import { createSearchRouter } from "./search.routes.js";
import { createCareersRouter } from "./careers.routes.js";
import { createPartnersRouter } from "./partners.routes.js";
import { createSupportRouter } from "./support.routes.js";
import { createFaqsRouter } from "./faqs.routes.js";
import { createNewsletterRouter } from "./newsletter.routes.js";
import { createDeliverySlotsRouter } from "./deliverySlots.routes.js";
import { createBlogsRouter } from "./blogs.routes.js";
import { createCartRouter } from "./cart.routes.js";
import { createWishlistRouter } from "./wishlist.routes.js";
import { createAddressRouter } from "./addresses.routes.js";
import { createProfileRouter } from "./profile.routes.js";
import { createCouponRouter } from "./coupons.routes.js";
import { createOrderRouter } from "./orders.routes.js";
import { createPrescriptionRouter } from "./prescriptions.routes.js";
import { createPaymentRouter } from "./payments.routes.js";

export interface WebsiteModuleDeps {
  prisma: PrismaClient;
  authenticateCustomer: RequestHandler;
  optionalAuthenticateCustomer: RequestHandler;
}

/**
 * Mounts all Customer Website Storefront routers under /api/v1/website.
 * Uses Central Auth in-process middlewares, constructor-injected PrismaClient,
 * and preserves the storefront { success, data } / { success: false, error } contract.
 */
export function createWebsiteModuleRouter(deps: WebsiteModuleDeps): Router {
  const { prisma, authenticateCustomer, optionalAuthenticateCustomer } = deps;
  const router = Router();

  router.use("/health", createHealthRouter({ prisma }));
  router.use("/home", createHomeRouter({ prisma }));
  router.use("/categories", createCategoryRouter({ prisma }));
  router.use("/stores", createStoreRouter({ prisma }));
  router.use(
    "/products",
    createProductRouter({ prisma, authenticateCustomer, optionalAuthenticateCustomer })
  );
  router.use("/offers", createOfferRouter({ prisma }));
  router.use("/contact", createContactRouter({ prisma }));
  router.use("/search", createSearchRouter({ prisma }));
  router.use("/careers", createCareersRouter({ prisma }));
  router.use("/partners", createPartnersRouter({ prisma }));
  router.use("/support", createSupportRouter({ prisma }));
  router.use("/faqs", createFaqsRouter({ prisma }));
  router.use("/newsletter", createNewsletterRouter({ prisma }));
  router.use("/delivery-slots", createDeliverySlotsRouter({ prisma }));
  router.use("/blogs", createBlogsRouter({ prisma }));

  router.use("/cart", createCartRouter({ prisma, authenticateCustomer }));
  router.use("/wishlist", createWishlistRouter({ prisma, authenticateCustomer }));
  router.use("/addresses", createAddressRouter({ prisma, authenticateCustomer }));
  router.use("/me/profile", createProfileRouter({ prisma, authenticateCustomer }));
  router.use("/coupons", createCouponRouter({ prisma, authenticateCustomer }));
  router.use("/orders", createOrderRouter({ prisma, authenticateCustomer }));
  router.use("/prescriptions", createPrescriptionRouter({ prisma, authenticateCustomer }));
  router.use("/payments", createPaymentRouter({ prisma, authenticateCustomer }));

  // Keep website-scoped error responses formatted with { success: false, error }
  router.use(websiteErrorHandler);

  return router;
}
