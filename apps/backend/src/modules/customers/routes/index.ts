import { Router, type RequestHandler } from "express";
import type { PrismaClient } from "../../../database/generated/client/client.js";
import { CustomerProfileRepository } from "../repositories/customer-profile.repository.js";
import { CustomerProfileService } from "../services/customer-profile.service.js";
import { CustomerProfileController } from "../controllers/customer-profile.controller.js";
import { createCustomerProfileRouter } from "./customer-profile.routes.js";

export interface CreateCustomerModuleDependencies {
  prisma: PrismaClient;
  authenticateCustomer: RequestHandler;
}

export function createCustomerModuleRouter(deps: CreateCustomerModuleDependencies): Router {
  const router = Router();

  const profileRepo = new CustomerProfileRepository(deps.prisma);
  const profileService = new CustomerProfileService(profileRepo);
  const profileController = new CustomerProfileController(profileService);

  router.use(createCustomerProfileRouter(profileController, deps.authenticateCustomer));

  return router;
}
