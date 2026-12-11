import crypto from "node:crypto";
import type {
  VendorTransactionType,
  SettlementStatus,
} from "../../../database/generated/client/client.js";
import { BadRequestError, NotFoundError } from "../../../errors/app-error.js";
import { VendorEarningsRepository } from "../repositories/vendor-earnings.repository.js";

export class VendorEarningsService {
  constructor(private readonly repo: VendorEarningsRepository) {}

  private resolveWindow(startDateStr?: string, endDateStr?: string) {
    const endDate = endDateStr ? new Date(endDateStr) : new Date();
    const startDate = startDateStr
      ? new Date(startDateStr)
      : new Date(endDate.getTime() - 7 * 24 * 3600 * 1000);
    return { startDate, endDate };
  }

  public async getSummary(
    vendorId: string,
    storeId: string,
    startDateStr?: string,
    endDateStr?: string
  ) {
    const { startDate, endDate } = this.resolveWindow(startDateStr, endDateStr);
    const snap = await this.repo.getSummarySnapshot({
      vendorId,
      storeId,
      startDate,
      endDate,
    });

    const totalSales = snap.completedOrders.reduce(
      (sum, o) => sum + Number(o.totalAmount),
      0
    );
    const ordersCount = snap.completedOrders.length;
    const avgOrderValue = ordersCount > 0 ? Number((totalSales / ordersCount).toFixed(2)) : 0;

    const availableToWithdraw = Math.max(
      0,
      Number((snap.unsettledGross - snap.withdrawnTotal).toFixed(2))
    );

    const sparklinePoints = snap.transactions
      .slice(-7)
      .map((t) => Number(t.netAmount));

    return {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      todaySales: Number(totalSales.toFixed(2)),
      ordersCount,
      avgOrderValue,
      payoutDue: Number(snap.unsettledGross.toFixed(2)),
      availableToWithdraw,
      pendingAmount: Number(snap.processingWithdrawals.toFixed(2)),
      sparklinePoints,
    };
  }

  public async getBreakdown(
    vendorId: string,
    storeId: string,
    startDateStr?: string,
    endDateStr?: string
  ) {
    const { startDate, endDate } = this.resolveWindow(startDateStr, endDateStr);
    const snap = await this.repo.getSummarySnapshot({
      vendorId,
      storeId,
      startDate,
      endDate,
    });

    const totalSalesGross = snap.completedOrders.reduce(
      (s, o) => s + Number(o.itemTotal),
      0
    );
    const platformCommission = snap.completedOrders.reduce(
      (s, o) => s + Number(o.platformCommission),
      0
    );
    const taxesGst = snap.completedOrders.reduce((s, o) => s + Number(o.taxesGst), 0);
    const adjustments = snap.transactions
      .filter((t) => t.type === "ADJUSTMENT" || t.type === "REFUND")
      .reduce((s, t) => s + (t.isPositive ? Number(t.netAmount) : -Number(t.netAmount)), 0);

    const netSettlementAmount = Math.max(
      0,
      Number((totalSalesGross - platformCommission - taxesGst + adjustments).toFixed(2))
    );
    const ordersCount = snap.completedOrders.length;
    const avgOrderValue = ordersCount > 0 ? Number((totalSalesGross / ordersCount).toFixed(2)) : 0;
    const commissionRate =
      totalSalesGross > 0
        ? Number(((platformCommission / totalSalesGross) * 100).toFixed(1))
        : 0;

    const nextSettlementDate = new Date();
    nextSettlementDate.setDate(nextSettlementDate.getDate() + 1);
    nextSettlementDate.setHours(10, 0, 0, 0);

    return {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      totalEarnings: netSettlementAmount,
      ordersCount,
      totalSalesGross: Number(totalSalesGross.toFixed(2)),
      platformCommission: Number(platformCommission.toFixed(2)),
      commissionRate,
      taxesGst: Number(taxesGst.toFixed(2)),
      adjustments: Number(adjustments.toFixed(2)),
      netSettlementAmount,
      avgOrderValue,
      nextSettlementDate: nextSettlementDate.toISOString(),
    };
  }

  public async listTransactions(
    vendorId: string,
    query: {
      type: "all" | "EARNINGS" | "ADJUSTMENT" | "REFUND";
      startDate?: string;
      endDate?: string;
      page: number;
      limit: number;
    }
  ) {
    const mappedType: VendorTransactionType | undefined =
      query.type === "all" ? undefined : query.type;

    const { items, total } = await this.repo.findTransactions({
      vendorId,
      type: mappedType,
      startDate: query.startDate ? new Date(query.startDate) : undefined,
      endDate: query.endDate ? new Date(query.endDate) : undefined,
      page: query.page,
      limit: query.limit,
    });

    return {
      transactions: items.map((tx) => ({
        id: tx.id,
        title: tx.title,
        type: tx.type,
        dateTime: tx.createdAt.toISOString(),
        paymentType: tx.paymentMethod === "PAID_ONLINE" ? "Online" : "COD",
        amount: Number(tx.netAmount),
        isPositive: tx.isPositive,
        statusLabel: tx.isSettled ? "Settled" : "Processed",
        isSettled: tx.isSettled,
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  public async getTransactionDetail(transactionId: string, vendorId: string) {
    const tx = await this.repo.findTransactionById(transactionId, vendorId);
    if (!tx) throw new NotFoundError("Transaction not found");

    const gross = Number(tx.grossAmount);
    const commission = Number(tx.commissionAmount);
    const commissionPercent =
      gross > 0 ? Number(((commission / gross) * 100).toFixed(1)) : 0;
    const gstOnCommission = Number(tx.gstOnCommission);

    return {
      id: tx.id,
      title: tx.title,
      type: tx.type,
      dateTime: tx.createdAt.toISOString(),
      paymentType: tx.paymentMethod === "PAID_ONLINE" ? "Online" : "COD",
      paymentMethod: tx.paymentMethod,
      orderStatus: tx.order?.status ?? "COMPLETED",
      settlementStatus: tx.isSettled ? "SETTLED" : "PENDING",
      settledOn: tx.settledAt?.toISOString() ?? null,
      itemCount: tx.order?._count.items ?? 0,
      itemTotal: Number(tx.order?.itemTotal ?? tx.grossAmount),
      packingCharge: Number(tx.order?.packingCharge ?? 0),
      taxesGst: Number(tx.order?.taxesGst ?? 0),
      platformCommission: commission,
      commissionPercent,
      gstOnCommission,
      gstPercent: 18,
      netEarned: Number(tx.netAmount),
    };
  }

  public async getStatementDownload(
    vendorId: string,
    storeId: string,
    startDateStr?: string,
    endDateStr?: string
  ) {
    const breakdown = await this.getBreakdown(vendorId, storeId, startDateStr, endDateStr);
    return {
      statementId: `STMT-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
      format: "pdf",
      generatedAt: new Date().toISOString(),
      summary: breakdown,
    };
  }

  public async listSettlements(
    vendorId: string,
    query: { status: "all" | "SETTLED" | "PROCESSING" | "FAILED"; page: number; limit: number }
  ) {
    const status: SettlementStatus | undefined =
      query.status === "all" ? undefined : query.status;

    const { items, total } = await this.repo.findSettlements({
      vendorId,
      status,
      page: query.page,
      limit: query.limit,
    });

    return {
      settlements: items.map((s) => ({
        id: s.id,
        settlementCode: s.settlementCode,
        period: s.periodLabel,
        amount: Number(s.netPayout),
        status: s.status,
        bankAccount: `XXXX${s.accountNumberLast4}`,
        bankName: s.bankName,
        transferDate: s.transferDate?.toISOString() ?? null,
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  public async getSettlementDetails(settlementId: string, vendorId: string) {
    const s = await this.repo.findSettlementById(settlementId, vendorId);
    if (!s) throw new NotFoundError("Settlement record not found");

    return {
      id: s.id,
      settlementCode: s.settlementCode,
      status: s.status,
      amount: Number(s.netPayout),
      transferDate: s.transferDate?.toISOString() ?? null,
      bankName: s.bankName,
      accountNumber: `XXXX${s.accountNumberLast4}`,
      utr: s.utr,
      period: s.periodLabel,
      ordersCompleted: s.ordersCompleted,
      totalSales: Number(s.totalSales),
      platformCommission: Number(s.platformCommission),
      commissionPercent: Number(s.commissionRate),
      otherAdjustments: Number(s.otherAdjustments),
      netPayout: Number(s.netPayout),
    };
  }

  public async requestWithdrawal(
    vendorId: string,
    input: { amount: number; bankAccountId: string; idempotencyKey?: string }
  ) {
    const idempotencyKey = input.idempotencyKey?.trim() || crypto.randomUUID();

    const result = await this.repo.createWithdrawalAtomic({
      vendorId,
      bankAccountId: input.bankAccountId,
      amount: input.amount,
      idempotencyKey,
    });

    if (result.kind === "BANK_NOT_FOUND") {
      throw new NotFoundError("Target bank account not found");
    }
    if (result.kind === "INSUFFICIENT_BALANCE") {
      throw new BadRequestError(
        `Insufficient withdrawable balance (available: ₹${result.availableBalance.toFixed(2)})`
      );
    }

    const w = result.withdrawal;
    return {
      idempotentReplay: result.kind === "IDEMPOTENT_HIT",
      withdrawalId: w.id,
      referenceId: w.referenceCode,
      status: w.status,
      amount: Number(w.amount),
      fee: Number(w.fee),
      netAmount: Number(w.netAmount),
      bankAccount: {
        bankName: w.bankAccount.bankName,
        maskedAccountNumber: `XXXX${w.bankAccount.accountNumberLast4}`,
      },
      steps: w.steps,
    };
  }

  public async getWithdrawalStatus(withdrawalId: string, vendorId: string) {
    const w = await this.repo.findWithdrawalById(withdrawalId, vendorId);
    if (!w) throw new NotFoundError("Withdrawal request not found");

    return {
      withdrawalId: w.id,
      referenceId: w.referenceCode,
      status: w.status,
      amount: Number(w.amount),
      fee: Number(w.fee),
      netAmount: Number(w.netAmount),
      bankAccount: {
        bankName: w.bankAccount.bankName,
        maskedAccountNumber: `XXXX${w.bankAccount.accountNumberLast4}`,
        ifscCode: w.bankAccount.ifscCode,
      },
      steps: w.steps,
      createdAt: w.createdAt.toISOString(),
    };
  }
}
