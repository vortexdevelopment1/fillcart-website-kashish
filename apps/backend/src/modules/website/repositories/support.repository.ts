import type { PrismaClient,  WebsiteSupportMessage  } from "../../../database/generated/client/client.js";

export interface CreateSupportMessageData {
  subject: string;
  category: string;
  orderId?: string | null;
  description: string;
  fullName?: string | null;
  email?: string | null;
  phone?: string | null;
  ticketNumber: string;
}

export class SupportRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createMessage({
    subject,
    category,
    orderId,
    description,
    fullName,
    email,
    phone,
    ticketNumber,
  }: CreateSupportMessageData): Promise<WebsiteSupportMessage> {
    return this.prisma.websiteSupportMessage.create({
      data: {
        ticketNumber,
        category,
        subject,
        orderId: orderId || null,
        description,
        fullName: fullName || null,
        email: email || null,
        phone: phone || null,
        status: "NEW",
      },
    });
  }
}
