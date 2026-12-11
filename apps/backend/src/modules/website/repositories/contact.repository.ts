import type { PrismaClient,  ContactEmailStatus, WebsiteContactMessage  } from "../../../database/generated/client/client.js";

export interface CreateContactData {
  fullName: string;
  email: string;
  phone?: string | null;
  subject?: string | null;
  message: string;
}

export interface UpdateEmailDeliveryData {
  emailStatus: ContactEmailStatus;
  emailError?: string | null;
  emailSentAt?: Date | null;
}

export class ContactRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create({
    fullName,
    email,
    phone,
    subject,
    message,
  }: CreateContactData): Promise<WebsiteContactMessage> {
    return this.prisma.websiteContactMessage.create({
      data: {
        fullName,
        email,
        phone: phone || null,
        subject: subject || null,
        message,
        status: "NEW",
        emailStatus: "PENDING",
      },
    });
  }

  async updateEmailDelivery(
    id: string,
    { emailStatus, emailError = null, emailSentAt = null }: UpdateEmailDeliveryData
  ): Promise<WebsiteContactMessage> {
    return this.prisma.websiteContactMessage.update({
      where: { id },
      data: {
        emailStatus,
        emailError: emailError || null,
        emailSentAt: emailSentAt || null,
      },
    });
  }

  async findMessagesForEmailResend({
    stalePendingBefore,
    limit = 100,
  }: { stalePendingBefore?: Date; limit?: number } = {}): Promise<WebsiteContactMessage[]> {
    const cutoff = stalePendingBefore || new Date(Date.now() - 24 * 60 * 60 * 1000);
    return this.prisma.websiteContactMessage.findMany({
      where: {
        OR: [
          { emailStatus: "SKIPPED" },
          { emailStatus: "FAILED" },
          {
            emailStatus: "PENDING",
            createdAt: { lt: cutoff },
          },
        ],
      },
      orderBy: { createdAt: "asc" },
      take: limit,
    });
  }
}
