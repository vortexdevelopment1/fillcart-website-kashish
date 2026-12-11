import { Router, type RequestHandler } from "express";
import type { PrismaClient } from "../../../database/generated/client/client.js";
import { CatalogRepository } from "../repositories/catalog.repository.js";
import { CatalogService } from "../services/catalog.service.js";
import { CatalogController } from "../controllers/catalog.controller.js";
import { createCatalogRouter } from "./catalog.routes.js";

export interface CreateCatalogModuleDependencies {
  prisma: PrismaClient;
  authenticateCustomer: RequestHandler;
}

export function createCatalogModuleRouter(deps: CreateCatalogModuleDependencies): Router {
  const repo = new CatalogRepository(deps.prisma);
  const service = new CatalogService(repo);
  const controller = new CatalogController(service);

  return createCatalogRouter(controller, deps.authenticateCustomer);
}
