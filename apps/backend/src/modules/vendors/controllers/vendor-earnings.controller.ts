import type { Request, Response, NextFunction } from "express";
import { VendorEarningsService } from "../services/vendor-earnings.service.js";

export class VendorEarningsController {
  constructor(private readonly service: VendorEarningsService) {}

  public getSummary = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.getSummary(
        req.vendorAuth!.vendorId!,
        req.vendorAuth!.storeId!,
        req.query.startDate as string | undefined,
        req.query.endDate as string | undefined
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getBreakdown = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.getBreakdown(
        req.vendorAuth!.vendorId!,
        req.vendorAuth!.storeId!,
        req.query.startDate as string | undefined,
        req.query.endDate as string | undefined
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public listTransactions = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const q = req.query as unknown as {
        type: "all" | "EARNINGS" | "ADJUSTMENT" | "REFUND";
        startDate?: string;
        endDate?: string;
        page: number;
        limit: number;
      };
      const result = await this.service.listTransactions(req.vendorAuth!.vendorId!, q);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getTransactionDetail = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.getTransactionDetail(
        req.params.transactionId as string,
        req.vendorAuth!.vendorId!
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public downloadStatement = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.getStatementDownload(
        req.vendorAuth!.vendorId!,
        req.vendorAuth!.storeId!,
        req.query.startDate as string | undefined,
        req.query.endDate as string | undefined
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public listSettlements = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const q = req.query as unknown as {
        status: "all" | "SETTLED" | "PROCESSING" | "FAILED";
        page: number;
        limit: number;
      };
      const result = await this.service.listSettlements(req.vendorAuth!.vendorId!, q);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getSettlementDetails = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.getSettlementDetails(
        req.params.settlementId as string,
        req.vendorAuth!.vendorId!
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public downloadSettlementStatement = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const details = await this.service.getSettlementDetails(
        req.params.settlementId as string,
        req.vendorAuth!.vendorId!
      );
      res.status(200).json({ format: "pdf", settlement: details });
    } catch (err) {
      next(err);
    }
  };

  public requestWithdrawal = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const headerKey = req.headers["idempotency-key"] as string | undefined;
      const result = await this.service.requestWithdrawal(req.vendorAuth!.vendorId!, {
        amount: req.body.amount as number,
        bankAccountId: req.body.bankAccountId as string,
        idempotencyKey: (req.body.idempotencyKey as string | undefined) || headerKey,
      });
      res.status(result.idempotentReplay ? 200 : 201).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getWithdrawalStatus = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.service.getWithdrawalStatus(
        req.params.withdrawalId as string,
        req.vendorAuth!.vendorId!
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
