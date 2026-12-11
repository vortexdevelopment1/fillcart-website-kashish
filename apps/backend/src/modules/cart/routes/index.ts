import { Router, type RequestHandler } from "express";
import type { PrismaClient } from "../../../database/generated/client/client.js";
import { CartRepository } from "../repositories/cart.repository.js";
import { CartService } from "../services/cart.service.js";
import { CartController } from "../controllers/cart.controller.js";
import { createCartRouter } from "./cart.routes.js";

export interface CreateCartModuleDependencies {
  prisma: PrismaClient;
  authenticateCustomer: RequestHandler;
}

export function createCartModuleRouter(deps: CreateCartModuleDependencies): Router {
  const repo = new CartRepository(deps.prisma);
  const service = new CartService(repo);
  const controller = new CartController(service);

  return createCartRouter(controller, deps.authenticateCustomer);
}
