import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router, type RequestHandler } from "express";
import { createPrescriptionController } from "../controllers/prescription.controller.js";
import { validate } from "../middlewares/validate.js";
import {
  createPrescriptionSchema,
  uploadPrescriptionSchema,
  prescriptionIdParamSchema,
} from "@fillcart/validations";

export function createPrescriptionRouter(deps: { prisma: PrismaClient; authenticateCustomer: RequestHandler }): Router {
  const { prisma, authenticateCustomer } = deps;
  const prescriptionRouter = Router();
  const { getPrescriptions, getPrescriptionById, createPrescription, uploadPrescription, downloadPrescriptionFile, deletePrescription } = createPrescriptionController(prisma);

  // All prescription endpoints require customer authentication
  prescriptionRouter.use(authenticateCustomer);

  prescriptionRouter.get("/", getPrescriptions);
  prescriptionRouter.post("/", validate(createPrescriptionSchema), createPrescription);
  prescriptionRouter.post("/upload", validate(uploadPrescriptionSchema), uploadPrescription);
  prescriptionRouter.get("/:id/file", validate(prescriptionIdParamSchema), downloadPrescriptionFile);
  prescriptionRouter.get("/:id", validate(prescriptionIdParamSchema), getPrescriptionById);
  prescriptionRouter.delete("/:id", validate(prescriptionIdParamSchema), deletePrescription);

  return prescriptionRouter;
}
