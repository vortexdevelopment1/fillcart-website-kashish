import {
  createEmailContactNotifier,
  resolveSmtpConfig,
  type ContactMessagePayload,
  type ContactNotificationResult,
  type ContactNotifier,
  type CreateEmailContactNotifierOptions,
} from "./emailContactNotifier.js";
import {
  createResendContactNotifier,
  resolveResendConfig,
  type CreateResendContactNotifierOptions,
} from "./resendContactNotifier.js";

export type CreateContactNotifierOptions = CreateEmailContactNotifierOptions &
  CreateResendContactNotifierOptions;

/**
 * Contact notification abstraction.
 * Selects Resend SDK when RESEND_API_KEY is configured, otherwise falls back to SMTP if configured.
 */
export function createContactNotifier(options: CreateContactNotifierOptions = {}): ContactNotifier {
  if (options.smtpConfig) {
    return createEmailContactNotifier(options);
  }
  if (options.resendConfig) {
    return createResendContactNotifier(options);
  }

  return {
    async notifyNewContactMessage(message: ContactMessagePayload): Promise<ContactNotificationResult> {
      const resendCfg = resolveResendConfig();
      if (resendCfg.apiKey) {
        return createResendContactNotifier(options).notifyNewContactMessage(message);
      }

      const smtpCfg = resolveSmtpConfig();
      if (smtpCfg.host && smtpCfg.receiverEmail) {
        return createEmailContactNotifier(options).notifyNewContactMessage(message);
      }

      return {
        status: "SKIPPED",
        error: "EMAIL_PROVIDER_NOT_CONFIGURED",
      };
    },
  };
}

const defaultContactNotifier = createContactNotifier();

export async function notifyNewContactMessage(
  message: ContactMessagePayload
): Promise<ContactNotificationResult> {
  return defaultContactNotifier.notifyNewContactMessage(message);
}
