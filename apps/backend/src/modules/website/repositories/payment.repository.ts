import type { PrismaClient,  Prisma  } from "../../../database/generated/client/client.js";

const PAYMENT_CREATE_INCLUDE = {
  order: {
    select: {
      id: true,
      orderNumber: true,
      total: true,
      status: true,
      paymentStatus: true,
    },
  },
} satisfies Prisma.WebsitePaymentInclude;

const PAYMENT_WITH_ORDER_INCLUDE = {
  order: true,
} satisfies Prisma.WebsitePaymentInclude;

export type PaymentWithOrderSummary = Prisma.WebsitePaymentGetPayload<{
  include: typeof PAYMENT_CREATE_INCLUDE;
}>;
export type PaymentWithOrder = Prisma.WebsitePaymentGetPayload<{
  include: typeof PAYMENT_WITH_ORDER_INCLUDE;
}>;

export class PaymentRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createPayment(
    data: Prisma.WebsitePaymentUncheckedCreateInput,
    tx: Prisma.TransactionClient | null = null
  ): Promise<PaymentWithOrderSummary> {
    const client = tx || this.prisma;
    return client.websitePayment.create({
      data,
      include: PAYMENT_CREATE_INCLUDE,
    });
  }

  async findPaymentById(
    id: string,
    tx: Prisma.TransactionClient | null = null
  ): Promise<PaymentWithOrder | null> {
    const client = tx || this.prisma;
    return client.websitePayment.findUnique({
      where: { id },
      include: PAYMENT_WITH_ORDER_INCLUDE,
    });
  }

  async findPaymentByIdAndUser(
    id: string,
    userId: string,
    tx: Prisma.TransactionClient | null = null
  ): Promise<PaymentWithOrder | null> {
    const client = tx || this.prisma;
    return client.websitePayment.findFirst({
      where: { id, userId },
      include: PAYMENT_WITH_ORDER_INCLUDE,
    });
  }

  async countFailedPaymentsByOrderId(
    orderId: string,
    tx: Prisma.TransactionClient | null = null
  ): Promise<number> {
    const client = tx || this.prisma;
    return client.websitePayment.count({
      where: {
        orderId,
        status: "FAILED",
      },
    });
  }

  async updatePayment(
    id: string,
    data: Prisma.WebsitePaymentUncheckedUpdateInput,
    tx: Prisma.TransactionClient | null = null
  ): Promise<PaymentWithOrder> {
    const client = tx || this.prisma;
    return client.websitePayment.update({
      where: { id },
      data,
      include: PAYMENT_WITH_ORDER_INCLUDE,
    });
  }

  async cancelActivePendingPayments(
    orderId: string,
    tx: Prisma.TransactionClient | null = null
  ): Promise<Prisma.BatchPayload> {
    const client = tx || this.prisma;
    return client.websitePayment.updateMany({
      where: {
        orderId,
        status: "OTP_PENDING",
      },
      data: {
        status: "CANCELLED",
      },
    });
  }
}
