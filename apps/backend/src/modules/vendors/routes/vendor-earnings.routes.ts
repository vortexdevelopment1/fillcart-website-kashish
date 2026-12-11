import { Router, type RequestHandler } from "express";
import { validateRequest } from "../../../middleware/validate-request.js";
import { requireVendorStore } from "../../../middleware/authenticate-vendor.js";
import {
  z,
  canonicalUuidSchema,
  dateRangeQuerySchema,
  listEarningsTransactionsQuerySchema,
  listSettlementsQuerySchema,
  createWithdrawalRequestSchema,
} from "@fillcart/validations";
import { VendorEarningsController } from "../controllers/vendor-earnings.controller.js";

const txIdParamsSchema = z.object({ transactionId: canonicalUuidSchema });
const settlementIdParamsSchema = z.object({ settlementId: canonicalUuidSchema });
const withdrawalIdParamsSchema = z.object({ withdrawalId: canonicalUuidSchema });

export function createVendorEarningsRouter(
  controller: VendorEarningsController,
  authenticateVendor: RequestHandler
): Router {
  const router = Router();

  router.get(
    "/earnings/summary",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ query: dateRangeQuerySchema }),
    controller.getSummary
  );

  router.get(
    "/earnings/breakdown",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ query: dateRangeQuerySchema }),
    controller.getBreakdown
  );

  router.get(
    "/earnings/transactions",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ query: listEarningsTransactionsQuerySchema }),
    controller.listTransactions
  );

  router.get(
    "/earnings/transactions/:transactionId",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: txIdParamsSchema }),
    controller.getTransactionDetail
  );

  router.get(
    "/earnings/statements/download",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ query: dateRangeQuerySchema }),
    controller.downloadStatement
  );

  router.get(
    "/settlements",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ query: listSettlementsQuerySchema }),
    controller.listSettlements
  );

  router.get(
    "/settlements/:settlementId",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: settlementIdParamsSchema }),
    controller.getSettlementDetails
  );

  router.get(
    "/settlements/:settlementId/statement",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: settlementIdParamsSchema }),
    controller.downloadSettlementStatement
  );

  router.post(
    "/withdrawals",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ body: createWithdrawalRequestSchema }),
    controller.requestWithdrawal
  );

  router.get(
    "/withdrawals/:withdrawalId/status",
    authenticateVendor,
    requireVendorStore,
    validateRequest({ params: withdrawalIdParamsSchema }),
    controller.getWithdrawalStatus
  );

  return router;
}
