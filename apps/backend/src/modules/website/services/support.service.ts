import type { PrismaClient } from "../../../database/generated/client/client.js";
import { SupportRepository } from "../repositories/support.repository.js";
import type { CreateSupportMessageInput } from "@fillcart/validations";

export type SupportMessagePayload = CreateSupportMessageInput["body"];

export interface SupportSubmitResult {
  id: string;
  ticketNumber: string;
  message: string;
}

export class SupportService {
  private readonly supportRepo: SupportRepository;

  constructor(prisma: PrismaClient) {
    this.supportRepo = new SupportRepository(prisma);
  }

  async submitSupportMessage(payload: SupportMessagePayload): Promise<SupportSubmitResult> {
    if (payload.honeypot || payload._hp) {
      return { id: "spam-filtered", ticketNumber: "TKT-SPAM", message: "Support ticket submitted successfully" };
    }

    const ticketNumber = `TKT-${Math.floor(100000 + Math.random() * 900000)}`;

    const record = await this.supportRepo.createMessage({
      ticketNumber,
      category: payload.category,
      subject: payload.subject,
      orderId: payload.orderId,
      description: payload.description,
      fullName: payload.fullName,
      email: payload.email,
      phone: payload.phone,
    });

    return {
      id: record.id,
      ticketNumber,
      message: "Support ticket created successfully",
    };
  }
}
