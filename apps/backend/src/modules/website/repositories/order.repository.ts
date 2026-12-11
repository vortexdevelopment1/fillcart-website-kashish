import type { PrismaClient,  WebsiteAddress, Prisma, WebsiteProduct  } from "../../../database/generated/client/client.js";

const ORDER_INCLUDE = {
  items: {
    include: {
      product: {
        select: {
          slug: true,
          primaryImageUrl: true,
          store: { select: { id: true, name: true, slug: true } },
        },
      },
    },
  },
  statusEvents: {
    orderBy: { createdAt: "asc" as const },
  },
  store: { select: { id: true, name: true, slug: true } },
} satisfies Prisma.WebsiteOrderInclude;

export type OrderWithDetails = Prisma.WebsiteOrderGetPayload<{ include: typeof ORDER_INCLUDE }>;
export type OrderProduct = Prisma.WebsiteProductGetPayload<{
  include: {
    store: { select: { id: true; name: true; slug: true } };
  };
}>;

export interface CreateOrderInputData {
  orderData: Prisma.WebsiteOrderUncheckedCreateInput;
  itemsData: Prisma.WebsiteOrderItemCreateWithoutOrderInput[];
  eventData: Prisma.WebsiteOrderStatusEventCreateWithoutOrderInput;
  redemptionData?: { couponId: string; userId: string } | null;
}

export class OrderRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async executeTransaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(fn);
  }

  async findProduct(
    identifier: string,
    tx: Prisma.TransactionClient | null = null
  ): Promise<OrderProduct | null> {
    const client = tx || this.prisma;
    return client.websiteProduct.findFirst({
      where: {
        isActive: true,
        OR: [{ id: identifier }, { slug: identifier }],
      },
      include: {
        store: { select: { id: true, name: true, slug: true } },
      },
    });
  }

  async findAddress(
    addressId: string,
    userId: string,
    tx: Prisma.TransactionClient | null = null
  ): Promise<WebsiteAddress | null> {
    const client = tx || this.prisma;
    return client.websiteAddress.findFirst({
      where: { id: addressId, userId },
    });
  }

  async createOrder(
    { orderData, itemsData, eventData, redemptionData }: CreateOrderInputData,
    tx: Prisma.TransactionClient | null = null
  ): Promise<OrderWithDetails> {
    const client = tx || this.prisma;

    const createdOrder = await client.websiteOrder.create({
      data: {
        ...orderData,
        statusEvents: {
          create: [eventData],
        },
      },
    });

    for (const itemData of itemsData) {
      await client.websiteOrderItem.create({
        data: {
          ...itemData,
          order: { connect: { id: createdOrder.id } },
        },
      });
    }

    if (redemptionData) {
      await client.websiteCouponRedemption.create({
        data: {
          couponId: redemptionData.couponId,
          userId: redemptionData.userId,
          orderId: createdOrder.id,
        },
      });
    }

    return client.websiteOrder.findUniqueOrThrow({
      where: { id: createdOrder.id },
      include: ORDER_INCLUDE,
    });
  }

  async decrementProductStock(
    productId: string,
    quantity: number,
    tx: Prisma.TransactionClient | null = null
  ): Promise<WebsiteProduct | null> {
    const client = tx || this.prisma;
    const product = await client.websiteProduct.findUnique({
      where: { id: productId },
      select: { countInStock: true },
    });
    if (product) {
      const newStock = Math.max(0, product.countInStock - quantity);
      return client.websiteProduct.update({
        where: { id: productId },
        data: {
          countInStock: newStock,
          inStock: newStock > 0,
        },
      });
    }
    return null;
  }

  async incrementProductStock(
    productId: string,
    quantity: number,
    tx: Prisma.TransactionClient | null = null
  ): Promise<WebsiteProduct | null> {
    const client = tx || this.prisma;
    const product = await client.websiteProduct.findUnique({
      where: { id: productId },
      select: { countInStock: true },
    });
    if (product) {
      const newStock = product.countInStock + quantity;
      return client.websiteProduct.update({
        where: { id: productId },
        data: {
          countInStock: newStock,
          inStock: true,
        },
      });
    }
    return null;
  }

  async findUserOrders(
    userId: string,
    { status, skip = 0, take = 10 }: { status?: string; skip?: number; take?: number }
  ): Promise<{ orders: OrderWithDetails[]; total: number }> {
    const where: Prisma.WebsiteOrderWhereInput = { userId };
    if (status) {
      where.status = status;
    }

    const [orders, total] = await Promise.all([
      this.prisma.websiteOrder.findMany({
        where,
        include: ORDER_INCLUDE,
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      this.prisma.websiteOrder.count({ where }),
    ]);

    return { orders, total };
  }

  async findUserOrderByIdOrNumber(
    orderIdOrNumber: string,
    userId: string
  ): Promise<OrderWithDetails | null> {
    return this.prisma.websiteOrder.findFirst({
      where: {
        userId,
        OR: [{ id: orderIdOrNumber }, { orderNumber: orderIdOrNumber }],
      },
      include: ORDER_INCLUDE,
    });
  }

  async updateOrderStatus(
    orderId: string,
    {
      status,
      cancelReason = null,
      cancelledAt = null,
      note = null,
    }: {
      status: string;
      cancelReason?: string | null;
      cancelledAt?: Date | null;
      note?: string | null;
    },
    tx: Prisma.TransactionClient | null = null
  ): Promise<OrderWithDetails> {
    const client = tx || this.prisma;
    const eventNote = note || `Order status updated to ${status}`;

    return client.websiteOrder.update({
      where: { id: orderId },
      data: {
        status,
        cancelReason,
        cancelledAt,
        statusEvents: {
          create: {
            status,
            note: eventNote,
          },
        },
      },
      include: ORDER_INCLUDE,
    });
  }
}
