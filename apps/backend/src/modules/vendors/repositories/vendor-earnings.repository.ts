import crypto from "node:crypto";
import type {
  PrismaClient,
  VendorTransactionType,
  SettlementStatus,
  Prisma,
} from "../../../database/generated/client/client.js";

export class VendorEarningsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async getSummarySnapshot(params: {
    vendorId: string;
    storeId: string;
    startDate: Date;
    endDate: Date;
  }) {
    const [
      transactions,
      unsettledPositiveAgg,
      unsettledNegativeAgg,
      processingWithdrawalsAgg,
      withdrawnTotalAgg,
      completedOrders,
    ] =
      await Promise.all([
        this.prisma.vendorEarningTransaction.findMany({
          where: {
            vendorId: params.vendorId,
            createdAt: { gte: params.startDate, lte: params.endDate },
          },
          select: {
            type: true,
            grossAmount: true,
            commissionAmount: true,
            gstOnCommission: true,
            netAmount: true,
            isPositive: true,
            createdAt: true,
          },
          orderBy: { createdAt: "asc" },
        }),
        this.prisma.vendorEarningTransaction.aggregate({
          where: { vendorId: params.vendorId, isSettled: false, isPositive: true },
          _sum: { netAmount: true },
        }),
        this.prisma.vendorEarningTransaction.aggregate({
          where: { vendorId: params.vendorId, isSettled: false, isPositive: false },
          _sum: { netAmount: true },
        }),
        this.prisma.vendorWithdrawal.aggregate({
          where: {
            vendorId: params.vendorId,
            settlementId: null,
            status: { in: ["REQUEST_SENT", "APPROVED", "TRANSFERRING"] },
          },
          _sum: { amount: true },
        }),
        this.prisma.vendorWithdrawal.aggregate({
          where: {
            vendorId: params.vendorId,
            settlementId: null,
            status: { in: ["REQUEST_SENT", "APPROVED", "TRANSFERRING", "CREDITED"] },
          },
          _sum: { amount: true },
        }),
        this.prisma.vendorOrder.findMany({
          where: {
            storeId: params.storeId,
            status: "COMPLETED",
            createdAt: { gte: params.startDate, lte: params.endDate },
          },
          select: {
            itemTotal: true,
            taxesGst: true,
            totalAmount: true,
            platformCommission: true,
            earnedAmount: true,
          },
        }),
      ]);

    const unsettledGross = Math.max(
      0,
      Number(unsettledPositiveAgg._sum.netAmount ?? 0) -
        Number(unsettledNegativeAgg._sum.netAmount ?? 0)
    );

    return {
      transactions,
      unsettledGross,
      processingWithdrawals: Number(processingWithdrawalsAgg._sum.amount ?? 0),
      withdrawnTotal: Number(withdrawnTotalAgg._sum.amount ?? 0),
      completedOrders,
    };
  }

  public async findTransactions(params: {
    vendorId: string;
    type?: VendorTransactionType;
    startDate?: Date;
    endDate?: Date;
    page: number;
    limit: number;
  }) {
    const where: Prisma.VendorEarningTransactionWhereInput = {
      vendorId: params.vendorId,
      ...(params.type ? { type: params.type } : {}),
      ...(params.startDate || params.endDate
        ? {
            createdAt: {
              ...(params.startDate ? { gte: params.startDate } : {}),
              ...(params.endDate ? { lte: params.endDate } : {}),
            },
          }
        : {}),
    };

    const skip = (params.page - 1) * params.limit;
    const [items, total] = await Promise.all([
      this.prisma.vendorEarningTransaction.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: params.limit,
      }),
      this.prisma.vendorEarningTransaction.count({ where }),
    ]);

    return { items, total };
  }

  public async findTransactionById(transactionId: string, vendorId: string) {
    return this.prisma.vendorEarningTransaction.findFirst({
      where: { id: transactionId, vendorId },
      include: {
        order: {
          include: {
            _count: { select: { items: true } },
          },
        },
        settlement: {
          select: {
            id: true,
            settlementCode: true,
            status: true,
            transferDate: true,
          },
        },
      },
    });
  }

  public async findSettlements(params: {
    vendorId: string;
    status?: SettlementStatus;
    page: number;
    limit: number;
  }) {
    const where: Prisma.VendorSettlementWhereInput = {
      vendorId: params.vendorId,
      ...(params.status ? { status: params.status } : {}),
    };

    const skip = (params.page - 1) * params.limit;
    const [items, total] = await Promise.all([
      this.prisma.vendorSettlement.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: params.limit,
      }),
      this.prisma.vendorSettlement.count({ where }),
    ]);

    return { items, total };
  }

  public async findSettlementById(settlementId: string, vendorId: string) {
    return this.prisma.vendorSettlement.findFirst({
      where: { id: settlementId, vendorId },
    });
  }

  public async createWithdrawalAtomic(params: {
    vendorId: string;
    bankAccountId: string;
    amount: number;
    idempotencyKey: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const lockKey = `withdrawal:${params.vendorId}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

      // 1. Idempotency check
      const existing = await tx.vendorWithdrawal.findUnique({
        where: {
          vendorId_idempotencyKey: {
            vendorId: params.vendorId,
            idempotencyKey: params.idempotencyKey,
          },
        },
        include: {
          bankAccount: { select: { bankName: true, accountNumberLast4: true } },
        },
      });
      if (existing) {
        return { kind: "IDEMPOTENT_HIT" as const, withdrawal: existing };
      }

      // 2. Ownership check for bank account
      const bankAccount = await tx.vendorBankAccount.findFirst({
        where: { id: params.bankAccountId, vendorId: params.vendorId },
      });
      if (!bankAccount) {
        return { kind: "BANK_NOT_FOUND" as const };
      }

      // 3. Recompute withdrawable balance atomically inside transaction
      const [earningsPosAgg, earningsNegAgg, withdrawnAgg] = await Promise.all([
        tx.vendorEarningTransaction.aggregate({
          where: { vendorId: params.vendorId, isSettled: false, isPositive: true },
          _sum: { netAmount: true },
        }),
        tx.vendorEarningTransaction.aggregate({
          where: { vendorId: params.vendorId, isSettled: false, isPositive: false },
          _sum: { netAmount: true },
        }),
        tx.vendorWithdrawal.aggregate({
          where: {
            vendorId: params.vendorId,
            settlementId: null,
            status: { in: ["REQUEST_SENT", "APPROVED", "TRANSFERRING", "CREDITED"] },
          },
          _sum: { amount: true },
        }),
      ]);

      const available = Math.max(
        0,
        Number(earningsPosAgg._sum.netAmount ?? 0) -
          Number(earningsNegAgg._sum.netAmount ?? 0) -
          Number(withdrawnAgg._sum.amount ?? 0)
      );

      if (params.amount > available) {
        return { kind: "INSUFFICIENT_BALANCE" as const, availableBalance: available };
      }

      const nowIso = new Date().toISOString();
      const steps = [
        { key: "request_sent", label: "Request sent", completed: true, timestamp: nowIso },
        { key: "approved", label: "Approved", completed: false, timestamp: null },
        { key: "transferring", label: "Transferring to bank", completed: false, timestamp: null },
        { key: "credited", label: "Money credited", completed: false, timestamp: null },
      ];

      const withdrawal = await tx.vendorWithdrawal.create({
        data: {
          id: crypto.randomUUID(),
          referenceCode: `WD-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
          vendorId: params.vendorId,
          bankAccountId: bankAccount.id,
          idempotencyKey: params.idempotencyKey,
          amount: params.amount,
          fee: 0,
          netAmount: params.amount,
          status: "REQUEST_SENT",
          steps,
        },
        include: {
          bankAccount: { select: { bankName: true, accountNumberLast4: true } },
        },
      });

      return { kind: "CREATED" as const, withdrawal };
    });
  }

  public async findWithdrawalById(withdrawalId: string, vendorId: string) {
    return this.prisma.vendorWithdrawal.findFirst({
      where: { id: withdrawalId, vendorId },
      include: {
        bankAccount: {
          select: { bankName: true, accountNumberLast4: true, ifscCode: true },
        },
      },
    });
  }
}
