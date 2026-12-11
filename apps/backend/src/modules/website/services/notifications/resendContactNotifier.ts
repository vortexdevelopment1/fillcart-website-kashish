import { Resend } from "resend";
import {
  buildContactEmailContent,
  sanitizeErrorMessage,
  sanitizeHeaderValue,
  type ContactMessagePayload,
  type ContactNotificationResult,
  type ContactNotifier,
} from "./emailContactNotifier.js";

const EMAIL_TIMEOUT_MS = 10000;

export interface ResendConfig {
  apiKey: string;
  contactEmail: string;
  fromEmail: string;
}

interface ResendSendResult {
  data?: { id?: string } | null;
  error?: unknown;
}

interface ResendClientLike {
  emails: {
    send(payload: {
      from: string;
      to: string[];
      replyTo: string;
      subject: string;
      text: string;
      html: string;
    }): Promise<ResendSendResult>;
  };
}

type ResendClientConstructor = new (apiKey: string) => ResendClientLike;

export interface CreateResendContactNotifierOptions {
  resendConfig?: Partial<ResendConfig>;
  ResendClient?: ResendClientConstructor;
  timeoutMs?: number;
}

function normalizeEnvString(value: unknown): string {
  const trimmed = String(value ?? "").trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Resolves Resend credentials and sender/recipient config strictly from env or explicit overrides.
 * Never invents missing email addresses, never falls back to unverified Gmail senders, and never exposes credentials.
 */
export function resolveResendConfig(overrides: Partial<ResendConfig> = {}): ResendConfig {
  const apiKey = normalizeEnvString(overrides.apiKey ?? process.env.RESEND_API_KEY);
  const contactEmail = normalizeEnvString(overrides.contactEmail ?? process.env.CONTACT_EMAIL);
  const fromEmail = normalizeEnvString(overrides.fromEmail ?? process.env.RESEND_FROM_EMAIL);

  return {
    apiKey,
    contactEmail,
    fromEmail,
  };
}

/**
 * Creates a Resend SDK-backed ContactNotifier implementation.
 */
export function createResendContactNotifier({
  resendConfig,
  ResendClient = Resend as unknown as ResendClientConstructor,
  timeoutMs = EMAIL_TIMEOUT_MS,
}: CreateResendContactNotifierOptions = {}): ContactNotifier {
  return {
    async notifyNewContactMessage(message: ContactMessagePayload): Promise<ContactNotificationResult> {
      const cfg = resolveResendConfig(resendConfig);

      if (!cfg.apiKey) {
        return {
          status: "SKIPPED",
          error: "RESEND_API_KEY_NOT_CONFIGURED",
        };
      }

      if (!cfg.contactEmail || !cfg.fromEmail) {
        const missing: string[] = [];
        if (!cfg.contactEmail) missing.push("CONTACT_EMAIL");
        if (!cfg.fromEmail) missing.push("RESEND_FROM_EMAIL");
        return {
          status: "SKIPPED",
          error: `RESEND_CONFIG_INCOMPLETE: missing ${missing.join(", ")}`,
        };
      }

      const client = new ResendClient(cfg.apiKey);
      const { subject, replyTo, text, html } = buildContactEmailContent(message);

      let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
      try {
        const result = await Promise.race([
          client.emails.send({
            from: sanitizeHeaderValue(cfg.fromEmail),
            to: [sanitizeHeaderValue(cfg.contactEmail)],
            replyTo,
            subject,
            text,
            html,
          }),
          new Promise<never>((_, reject) => {
            timeoutHandle = setTimeout(() => {
              const timeoutErr = new Error("Resend notification timed out") as Error & { code?: string };
              timeoutErr.code = "ETIMEDOUT";
              reject(timeoutErr);
            }, timeoutMs);
          }),
        ]);

        if (result?.error) {
          return {
            status: "FAILED",
            error: sanitizeErrorMessage(result.error),
          };
        }

        if (!result?.data?.id) {
          return {
            status: "FAILED",
            error: "RESEND_NO_MESSAGE_ID_RETURNED",
          };
        }

        return {
          status: "SENT",
          sentAt: new Date(),
          providerId: result.data.id,
          error: null,
        };
      } catch (err) {
        return {
          status: "FAILED",
          error: sanitizeErrorMessage(err),
        };
      } finally {
        if (timeoutHandle) clearTimeout(timeoutHandle);
      }
    },
  };
}
