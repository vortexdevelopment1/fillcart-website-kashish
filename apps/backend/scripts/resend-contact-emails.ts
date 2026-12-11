import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv, validateConfig } from "../src/config/env.js";
import { getPrismaClient } from "../src/database/client/prisma.js";
import { ContactRepository } from "../src/modules/website/repositories/contact.repository.js";
import { ContactService } from "../src/modules/website/services/contact.service.js";
import { createContactNotifier } from "../src/modules/website/services/notifications/contactNotifier.js";
import {
  sanitizeErrorMessage,
  type ContactNotifier,
} from "../src/modules/website/services/notifications/emailContactNotifier.js";
import { logger } from "../src/modules/website/utils/logger.js";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export interface ResendContactEmailsOptions {
  dryRun?: boolean;
  limit?: number;
  now?: Date;
  contactRepo: ContactRepository;
  notifier?: ContactNotifier;
}

export interface ResendContactEmailsSummary {
  dryRun: boolean;
  total: number;
  sent: number;
  failed: number;
  skipped: number;
  messageIds: string[];
}

/**
 * Finds SKIPPED, FAILED, and >1-day-old PENDING contact messages (oldest first)
 * and attempts to send email notifications for each.
 */
export async function resendContactEmails({
  dryRun = false,
  limit = 100,
  now = new Date(),
  contactRepo,
  notifier = createContactNotifier(),
}: ResendContactEmailsOptions): Promise<ResendContactEmailsSummary> {
  const stalePendingBefore = new Date(now.getTime() - ONE_DAY_MS);
  const messages = await contactRepo.findMessagesForEmailResend({
    stalePendingBefore,
    limit,
  });

  const summary: ResendContactEmailsSummary = {
    dryRun,
    total: messages.length,
    sent: 0,
    failed: 0,
    skipped: 0,
    messageIds: messages.map((m) => m.id),
  };

  if (dryRun) {
    logger.info("Contact resend dry-run", {
      total: summary.total,
      ids: summary.messageIds,
    });
    return summary;
  }

  const contactService = new ContactService({ contactRepo, notifier });

  for (const msg of messages) {
    const outcome = await contactService.dispatchNotification(msg);
    if (outcome?.status === "SENT") summary.sent += 1;
    else if (outcome?.status === "FAILED") summary.failed += 1;
    else summary.skipped += 1;
  }

  logger.info("Contact resend completed", {
    total: summary.total,
    sent: summary.sent,
    failed: summary.failed,
    skipped: summary.skipped,
  });

  return summary;
}

const isCliEntry =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCliEntry) {
  loadEnv();
  const config = validateConfig(process.env);
  const prisma = getPrismaClient(config);
  const dryRun = process.argv.includes("--dry-run");

  resendContactEmails({
    dryRun,
    contactRepo: new ContactRepository(prisma),
  })
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
    })
    .catch((err) => {
      logger.error("Contact resend script failed", {
        error: sanitizeErrorMessage(err),
      });
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
