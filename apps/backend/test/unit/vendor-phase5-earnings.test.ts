import { describe, it, expect, beforeEach, vi } from "vitest";
import { VendorEarningsService } from "../../src/modules/vendors/services/vendor-earnings.service.js";

describe("Phase 5 — Vendor Earnings, Settlements & Idempotent Withdrawals", () => {
  let service: VendorEarningsService;
  let mockRepo: any;

  beforeEach(() => {
    mockRepo = {
      getSummarySnapshot: vi.fn(),
      findTransactions: vi.fn(),
      findTransactionById: vi.fn(),
      findSettlements: vi.fn(),
      findSettlementById: vi.fn(),
      createWithdrawalAtomic: vi.fn(),
      findWithdrawalById: vi.fn(),
    };
    service = new VendorEarningsService(mockRepo);
  });

  it("computes availableToWithdraw subtracting active/credited withdrawals without going negative", async () => {
    mockRepo.getSummarySnapshot.mockResolvedValueOnce({
      transactions: [{ type: "EARNINGS", netAmount: 1000, isPositive: true }],
      unsettledGross: 2500,
      processingWithdrawals: 500,
      withdrawnTotal: 1000,
      completedOrders: [
        { totalAmount: 1200, itemTotal: 1100, taxesGst: 50, platformCommission: 110, earnedAmount: 990 },
      ],
    });

    const summary = await service.getSummary("vendor-1", "store-1");
    expect(summary.availableToWithdraw).toBe(1500);
    expect(summary.pendingAmount).toBe(500);
    expect(summary.todaySales).toBe(1200);
  });

  it("handles idempotent replay and insufficient balance on withdrawal request", async () => {
    mockRepo.createWithdrawalAtomic.mockResolvedValueOnce({
      kind: "INSUFFICIENT_BALANCE",
      availableBalance: 400,
    });

    await expect(
      service.requestWithdrawal("vendor-1", {
        amount: 1000,
        bankAccountId: "550e8400-e29b-41d4-a716-446655440000",
        idempotencyKey: "idem-key-1234",
      })
    ).rejects.toMatchObject({ statusCode: 400 });

    mockRepo.createWithdrawalAtomic.mockResolvedValueOnce({
      kind: "IDEMPOTENT_HIT",
      withdrawal: {
        id: "wd-1",
        referenceCode: "WD-ABCD1234",
        status: "REQUEST_SENT",
        amount: 1000,
        fee: 0,
        netAmount: 1000,
        bankAccount: { bankName: "HDFC", accountNumberLast4: "9012" },
        steps: [],
      },
    });

    const replay = await service.requestWithdrawal("vendor-1", {
      amount: 1000,
      bankAccountId: "550e8400-e29b-41d4-a716-446655440000",
      idempotencyKey: "idem-key-1234",
    });

    expect(replay.idempotentReplay).toBe(true);
    expect(replay.referenceId).toBe("WD-ABCD1234");
    expect(replay.bankAccount.maskedAccountNumber).toBe("XXXX9012");
  });
});
