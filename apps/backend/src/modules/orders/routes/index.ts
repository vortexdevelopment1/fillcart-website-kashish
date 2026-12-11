import { Router, type RequestHandler } from "express";
import type { PrismaClient } from "../../../database/generated/client/client.js";
import { CustomerOrdersRepository } from "../repositories/customer-orders.repository.js";
import { CustomerOrdersService } from "../services/customer-orders.service.js";
import { CustomerOrdersController } from "../controllers/customer-orders.controller.js";
import { createCustomerOrdersRouter } from "./customer-orders.routes.js";

export interface CreateCustomerOrdersModuleDependencies {
  prisma: PrismaClient;
  authenticateCustomer: RequestHandler;
}

export function createCustomerOrdersModuleRouter(
  deps: CreateCustomerOrdersModuleDependencies
): Router {
  const repo = new CustomerOrdersRepository(deps.prisma);
  const service = new CustomerOrdersService(repo);
  const controller = new CustomerOrdersController(service);

  return createCustomerOrdersRouter(controller, deps.authenticateCustomer);
}
