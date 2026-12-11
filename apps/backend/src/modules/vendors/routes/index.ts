import { Router, type RequestHandler } from "express";
import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { IStorageService } from "../../../infrastructure/storage/index.js";
import type { VendorOrderEventBus } from "../../../infrastructure/messaging/vendor-events.js";
import type { OtpService } from "../../auth/services/otp.service.js";
import { VendorOnboardingRepository } from "../repositories/vendor-onboarding.repository.js";
import { VendorOnboardingService } from "../services/vendor-onboarding.service.js";
import { VendorOnboardingController } from "../controllers/vendor-onboarding.controller.js";
import { createVendorOnboardingRouter } from "./vendor-onboarding.routes.js";
import { VendorDashboardRepository } from "../repositories/vendor-dashboard.repository.js";
import { VendorDashboardService } from "../services/vendor-dashboard.service.js";
import { VendorDashboardController } from "../controllers/vendor-dashboard.controller.js";
import { createVendorDashboardRouter } from "./vendor-dashboard.routes.js";
import { VendorOrdersRepository } from "../repositories/vendor-orders.repository.js";
import { VendorOrdersService } from "../services/vendor-orders.service.js";
import { VendorOrdersController } from "../controllers/vendor-orders.controller.js";
import { createVendorOrdersRouter } from "./vendor-orders.routes.js";
import { VendorInventoryRepository } from "../repositories/vendor-inventory.repository.js";
import { VendorInventoryService } from "../services/vendor-inventory.service.js";
import { VendorInventoryController } from "../controllers/vendor-inventory.controller.js";
import { createVendorInventoryRouter } from "./vendor-inventory.routes.js";
import { VendorEarningsRepository } from "../repositories/vendor-earnings.repository.js";
import { VendorEarningsService } from "../services/vendor-earnings.service.js";
import { VendorEarningsController } from "../controllers/vendor-earnings.controller.js";
import { createVendorEarningsRouter } from "./vendor-earnings.routes.js";
import { VendorAnalyticsRepository } from "../repositories/vendor-analytics.repository.js";
import { VendorAnalyticsService } from "../services/vendor-analytics.service.js";
import { VendorAnalyticsController } from "../controllers/vendor-analytics.controller.js";
import { createVendorAnalyticsRouter } from "./vendor-analytics.routes.js";
import { VendorPromotionsRepository } from "../repositories/vendor-promotions.repository.js";
import { VendorPromotionsService } from "../services/vendor-promotions.service.js";
import { VendorPromotionsController } from "../controllers/vendor-promotions.controller.js";
import { createVendorPromotionsRouter } from "./vendor-promotions.routes.js";
import { VendorProfileRepository } from "../repositories/vendor-profile.repository.js";
import { VendorProfileService } from "../services/vendor-profile.service.js";
import { VendorProfileController } from "../controllers/vendor-profile.controller.js";
import { createVendorProfileRouter } from "./vendor-profile.routes.js";

export interface CreateVendorModuleDependencies {
  prisma: PrismaClient;
  storage: IStorageService;
  otpService: OtpService;
  eventBus: VendorOrderEventBus;
  kycSecret: string;
  authenticateVendor: RequestHandler;
  authenticateVendorStream: RequestHandler;
}

export function createVendorModuleRouter(deps: CreateVendorModuleDependencies): Router {
  const router = Router();

  const onboardingRepo = new VendorOnboardingRepository(deps.prisma);
  const onboardingService = new VendorOnboardingService(
    onboardingRepo,
    deps.storage,
    deps.otpService,
    deps.kycSecret
  );
  const onboardingController = new VendorOnboardingController(onboardingService);
  router.use(createVendorOnboardingRouter(onboardingController, deps.authenticateVendor));

  const dashboardRepo = new VendorDashboardRepository(deps.prisma);
  const dashboardService = new VendorDashboardService(dashboardRepo, deps.eventBus);
  const dashboardController = new VendorDashboardController(dashboardService, deps.eventBus);
  router.use(
    createVendorDashboardRouter(
      dashboardController,
      deps.authenticateVendor,
      deps.authenticateVendorStream
    )
  );

  const ordersRepo = new VendorOrdersRepository(deps.prisma);
  const ordersService = new VendorOrdersService(ordersRepo, deps.eventBus, deps.kycSecret);
  const ordersController = new VendorOrdersController(ordersService);
  router.use(createVendorOrdersRouter(ordersController, deps.authenticateVendor));

  const inventoryRepo = new VendorInventoryRepository(deps.prisma);
  const inventoryService = new VendorInventoryService(inventoryRepo);
  const inventoryController = new VendorInventoryController(inventoryService);
  router.use(createVendorInventoryRouter(inventoryController, deps.authenticateVendor));

  const earningsRepo = new VendorEarningsRepository(deps.prisma);
  const earningsService = new VendorEarningsService(earningsRepo);
  const earningsController = new VendorEarningsController(earningsService);
  router.use(createVendorEarningsRouter(earningsController, deps.authenticateVendor));

  const analyticsRepo = new VendorAnalyticsRepository(deps.prisma);
  const analyticsService = new VendorAnalyticsService(analyticsRepo);
  const analyticsController = new VendorAnalyticsController(analyticsService);
  router.use(createVendorAnalyticsRouter(analyticsController, deps.authenticateVendor));

  const promotionsRepo = new VendorPromotionsRepository(deps.prisma);
  const promotionsService = new VendorPromotionsService(promotionsRepo);
  const promotionsController = new VendorPromotionsController(promotionsService);
  router.use(createVendorPromotionsRouter(promotionsController, deps.authenticateVendor));

  const profileRepo = new VendorProfileRepository(deps.prisma);
  const profileService = new VendorProfileService(profileRepo, deps.kycSecret);
  const profileController = new VendorProfileController(profileService);
  router.use(createVendorProfileRouter(profileController, deps.authenticateVendor));

  return router;
}
