import { Router, type RequestHandler } from "express";
import type { PrismaClient } from "../../../database/generated/client/client.js";
import { CustomerAddressRepository } from "../repositories/customer-address.repository.js";
import { CustomerAddressService } from "../services/customer-address.service.js";
import { CustomerAddressController } from "../controllers/customer-address.controller.js";
import { createCustomerAddressRouter } from "./customer-address.routes.js";

export interface CreateAddressModuleDependencies {
  prisma: PrismaClient;
  authenticateCustomer: RequestHandler;
}

export function createAddressModuleRouter(deps: CreateAddressModuleDependencies): Router {
  const repo = new CustomerAddressRepository(deps.prisma);
  const service = new CustomerAddressService(repo);
  const controller = new CustomerAddressController(service);

  return createCustomerAddressRouter(controller, deps.authenticateCustomer);
}
