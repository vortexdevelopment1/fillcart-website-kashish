import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { NextFunction, Request, Response } from "express";
import {
  PrescriptionService,
  type CreatePrescriptionPayload,
  type UploadPrescriptionPayload,
} from "../services/prescription.service.js";

export function createPrescriptionController(prisma: PrismaClient) {
  const prescriptionService = new PrescriptionService(prisma);

  async function getPrescriptions(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      const prescriptions = await prescriptionService.getPrescriptions(req.customerAuth!.userId);
      return res.status(200).json({
        success: true,
        data: prescriptions,
      });
    } catch (err) {
      next(err);
    }
  }

  async function getPrescriptionById(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      const prescription = await prescriptionService.getPrescriptionById(
        req.customerAuth!.userId,
        String(req.params.id)
      );
      return res.status(200).json({
        success: true,
        data: prescription,
      });
    } catch (err) {
      next(err);
    }
  }

  async function createPrescription(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      const prescription = await prescriptionService.createPrescription(
        req.customerAuth!.userId,
        req.body as CreatePrescriptionPayload
      );
      return res.status(201).json({
        success: true,
        data: prescription,
      });
    } catch (err) {
      next(err);
    }
  }

  async function uploadPrescription(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      const prescription = await prescriptionService.uploadPrescription(
        req.customerAuth!.userId,
        req.body as UploadPrescriptionPayload
      );
      return res.status(201).json({
        success: true,
        data: prescription,
      });
    } catch (err) {
      next(err);
    }
  }

  async function downloadPrescriptionFile(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      const fileInfo = await prescriptionService.getPrescriptionFile(
        req.customerAuth!.userId,
        String(req.params.id)
      );
      res.setHeader("Cache-Control", "private, no-store");
      return res.redirect(fileInfo.externalUrl);
    } catch (err) {
      next(err);
    }
  }

  async function deletePrescription(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      const result = await prescriptionService.deletePrescription(
        req.customerAuth!.userId,
        String(req.params.id)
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
    getPrescriptions,
    getPrescriptionById,
    createPrescription,
    uploadPrescription,
    downloadPrescriptionFile,
    deletePrescription,
  };
}
