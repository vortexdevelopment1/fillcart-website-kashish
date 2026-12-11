import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { WebsiteContactMessage } from "../../../database/generated/client/client.js";
import { ContactRepository, type CreateContactData } from "../repositories/contact.repository.js";
import { createContactNotifier } from "./notifications/contactNotifier.js";
import {
  sanitizeErrorMessage,
  type ContactNotificationResult,
  type ContactNotifier,
} from "./notifications/emailContactNotifier.js";
import { logger } from "../utils/logger.js";

export interface ContactServiceDependencies {
  prisma?: PrismaClient;
  contactRepo?: ContactRepository;
  notifier?: ContactNotifier;
}

export type CreateContactPayload = CreateContactData;

export class ContactService {
  private readonly contactRepo: ContactRepository;
  private readonly notifier: ContactNotifier;
  public lastNotificationPromise: Promise<ContactNotificationResult> | null;

  constructor({ prisma, contactRepo, notifier }: ContactServiceDependencies = {}) {
    if (!contactRepo && !prisma) throw new Error('ContactService requires prisma or contactRepo');
    this.contactRepo = contactRepo || new ContactRepository(prisma!);
    this.notifier = notifier || createContactNotifier();
    this.lastNotificationPromise = null;
  }

  async createMessage(payload: CreateContactPayload): Promise<{ id: string }> {
    const record = await this.contactRepo.create(payload);

    // Dispatch notification asynchronously without blocking the HTTP response
    this.lastNotificationPromise = this.dispatchNotification(record);

    return { id: record.id };
  }

  async dispatchNotification(record: WebsiteContactMessage): Promise<ContactNotificationResult> {
    try {
      const outcome = await this.notifier.notifyNewContactMessage(record);
      const status = outcome?.status || "SKIPPED";

      if (status === "SENT") {
        await this.contactRepo.updateEmailDelivery(record.id, {
          emailStatus: "SENT",
          emailSentAt: outcome.sentAt || new Date(),
          emailError: null,
        });
        return outcome;
      }

      if (status === "FAILED") {
        const safeError = outcome?.error || "EMAIL_SEND_FAILED";
        logger.error("Contact notification email failed", {
          contactMessageId: record.id,
          error: safeError,
        });
        await this.contactRepo.updateEmailDelivery(record.id, {
          emailStatus: "FAILED",
          emailError: safeError,
          emailSentAt: null,
        });
        return outcome;
      }

      await this.contactRepo.updateEmailDelivery(record.id, {
        emailStatus: "SKIPPED",
        emailError: outcome?.error || "SMTP_NOT_CONFIGURED",
        emailSentAt: null,
      });
      return outcome;
    } catch (err) {
      const safeError = sanitizeErrorMessage(err);
      logger.error("Contact notification unexpected error", {
        contactMessageId: record.id,
        error: safeError,
      });
      try {
        await this.contactRepo.updateEmailDelivery(record.id, {
          emailStatus: "FAILED",
          emailError: safeError,
          emailSentAt: null,
        });
      } catch (dbErr) {
        logger.error("Failed to update contact email status", {
          contactMessageId: record.id,
          error: sanitizeErrorMessage(dbErr),
        });
      }
      return { status: "FAILED", error: safeError };
    }
  }
}
