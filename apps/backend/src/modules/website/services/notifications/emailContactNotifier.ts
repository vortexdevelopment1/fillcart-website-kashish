import nodemailer from "nodemailer";

const EMAIL_TIMEOUT_MS = 10000;

export interface ContactMessagePayload {
  id?: string | number | null;
  fullName?: string | null;
  email?: string | null;
  phone?: string | null;
  subject?: string | null;
  message?: string | null;
  createdAt?: Date | string | number | null;
}

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  receiverEmail: string;
}

export interface ContactNotificationResult {
  status: "SENT" | "FAILED" | "SKIPPED";
  sentAt?: Date;
  providerId?: string;
  error: string | null;
}

export interface ContactNotifier {
  notifyNewContactMessage(message: ContactMessagePayload): Promise<ContactNotificationResult>;
}

interface MailerTransport {
  sendMail(mailOptions: {
    from: string;
    to: string;
    replyTo: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<unknown>;
  close?: () => void;
}

interface MailerLike {
  createTransport(options: Record<string, unknown>): MailerTransport;
}

export interface CreateEmailContactNotifierOptions {
  smtpConfig?: Partial<SmtpConfig>;
  mailer?: MailerLike;
  timeoutMs?: number;
}

interface ErrorLike {
  code?: unknown;
  name?: unknown;
  statusCode?: unknown;
  message?: unknown;
}

/**
 * Escapes untrusted user text before embedding in HTML emails.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Removes CR/LF control characters to prevent SMTP header injection.
 */
export function sanitizeHeaderValue(value: unknown): string {
  return String(value ?? "").replace(/[\r\n]+/g, " ").trim();
}

/**
 * Produces a short, secret-free error code/message suitable for DB storage & logs.
 */
export function sanitizeErrorMessage(err: unknown): string {
  if (!err) return "UNKNOWN_EMAIL_ERROR";
  const e = err as ErrorLike;
  const code = e.code
    ? String(e.code).trim()
    : e.name && e.name !== "Error"
    ? String(e.name).trim()
    : e.statusCode
    ? `HTTP_${e.statusCode}`
    : "";
  const rawMessage = e.message
    ? String(e.message)
        .replace(/\bre_[A-Za-z0-9_]+\b/g, "[REDACTED]")
        .replace(/\s+/g, " ")
        .trim()
    : "";
  const combined =
    code && rawMessage && !rawMessage.includes(code)
      ? `${code}: ${rawMessage}`
      : code || rawMessage || "EMAIL_SEND_FAILED";
  return combined.slice(0, 200);
}

/**
 * Resolves SMTP configuration from explicit overrides or environment.
 */
export function resolveSmtpConfig(overrides: Partial<SmtpConfig> = {}): SmtpConfig {
  const host = (overrides.host ?? process.env.SMTP_HOST ?? "").trim();
  const secure =
    overrides.secure !== undefined
      ? Boolean(overrides.secure)
      : process.env.SMTP_SECURE === "true";
  const parsedPort = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : undefined;
  const port = overrides.port ?? (parsedPort && !Number.isNaN(parsedPort) ? parsedPort : undefined) ?? (secure ? 465 : 587);
  const user = (overrides.user ?? process.env.SMTP_USER ?? "").trim();
  const pass = overrides.pass ?? process.env.SMTP_PASS ?? "";
  const from = (overrides.from ?? process.env.SMTP_FROM ?? (user || "no-reply@fillcarts.local")).trim();
  const receiverEmail = (overrides.receiverEmail ?? process.env.CONTACT_RECEIVER_EMAIL ?? "").trim();

  return {
    host,
    port,
    secure,
    user,
    pass,
    from,
    receiverEmail,
  };
}

/**
 * Builds subject, plain-text, and escaped HTML email content for a contact message.
 */
export function buildContactEmailContent(message: ContactMessagePayload): {
  subject: string;
  replyTo: string;
  text: string;
  html: string;
} {
  const cleanSubject = sanitizeHeaderValue(message.subject) || "General Inquiry";
  const subject = `[FillCarts Contact] ${cleanSubject}`;
  const replyTo = sanitizeHeaderValue(message.email);
  const submittedAt = message.createdAt
    ? new Date(message.createdAt).toISOString()
    : new Date().toISOString();

  const fullName = String(message.fullName || "");
  const email = String(message.email || "");
  const phone = message.phone ? String(message.phone) : "Not provided";
  const displaySubject = message.subject ? String(message.subject) : "General Inquiry";
  const bodyText = String(message.message || "");
  const id = String(message.id || "");

  const text = [
    "New FillCarts Contact Us Submission",
    "-----------------------------------",
    `Message ID: ${id}`,
    `Submitted At: ${submittedAt}`,
    `Name: ${fullName}`,
    `Email: ${email}`,
    `Phone: ${phone}`,
    `Subject: ${displaySubject}`,
    "",
    "Message:",
    bodyText,
  ].join("\n");

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin: 0; padding: 16px; background-color: #F4F5F8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #111827;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 12px; overflow: hidden;">
    <tr>
      <td style="padding: 20px 24px; background-color: #111827; color: #FFFFFF;">
        <div style="font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #FBBF24;">FillCarts Support</div>
        <h2 style="margin: 6px 0 0; font-size: 18px; line-height: 1.4; color: #FFFFFF;">New Contact Us Message</h2>
      </td>
    </tr>
    <tr>
      <td style="padding: 20px 24px;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse: collapse; margin-bottom: 16px; font-size: 14px; line-height: 1.5;">
          <tr>
            <td style="padding: 6px 0; font-weight: 700; color: #4B5563; width: 120px; vertical-align: top;">Name</td>
            <td style="padding: 6px 0; color: #111827; word-break: break-word;">${escapeHtml(fullName)}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; font-weight: 700; color: #4B5563; vertical-align: top;">Email</td>
            <td style="padding: 6px 0; color: #111827; word-break: break-word;">${escapeHtml(email)}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; font-weight: 700; color: #4B5563; vertical-align: top;">Phone</td>
            <td style="padding: 6px 0; color: #111827; word-break: break-word;">${escapeHtml(phone)}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; font-weight: 700; color: #4B5563; vertical-align: top;">Subject</td>
            <td style="padding: 6px 0; color: #111827; word-break: break-word;">${escapeHtml(displaySubject)}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; font-weight: 700; color: #4B5563; vertical-align: top;">Message ID</td>
            <td style="padding: 6px 0; color: #6B7280; font-size: 12px; word-break: break-all;">${escapeHtml(id)}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; font-weight: 700; color: #4B5563; vertical-align: top;">Submitted At</td>
            <td style="padding: 6px 0; color: #6B7280; font-size: 12px;">${escapeHtml(submittedAt)}</td>
          </tr>
        </table>
        <div style="padding: 14px 16px; background-color: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 8px; font-size: 14px; line-height: 1.6; color: #111827; word-break: break-word;">
          <div style="font-weight: 700; color: #374151; margin-bottom: 6px;">Message</div>
          <div>${escapeHtml(bodyText).replace(/\r?\n/g, "<br />")}</div>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  return { subject, replyTo, text, html };
}

/**
 * Creates a nodemailer-backed ContactNotifier implementation.
 */
export function createEmailContactNotifier({
  smtpConfig,
  mailer = nodemailer as unknown as MailerLike,
  timeoutMs = EMAIL_TIMEOUT_MS,
}: CreateEmailContactNotifierOptions = {}): ContactNotifier {
  return {
    async notifyNewContactMessage(message: ContactMessagePayload): Promise<ContactNotificationResult> {
      const cfg = resolveSmtpConfig(smtpConfig);

      if (!cfg.host || !cfg.receiverEmail) {
        return {
          status: "SKIPPED",
          error: "SMTP_NOT_CONFIGURED",
        };
      }

      const transportOptions: Record<string, unknown> = {
        host: cfg.host,
        port: cfg.port,
        secure: cfg.secure,
        connectionTimeout: timeoutMs,
        greetingTimeout: timeoutMs,
        socketTimeout: timeoutMs,
      };

      if (cfg.user && cfg.pass) {
        transportOptions.auth = {
          user: cfg.user,
          pass: cfg.pass,
        };
      }

      const transporter = mailer.createTransport(transportOptions);
      const { subject, replyTo, text, html } = buildContactEmailContent(message);

      let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          transporter.sendMail({
            from: sanitizeHeaderValue(cfg.from),
            to: sanitizeHeaderValue(cfg.receiverEmail),
            replyTo,
            subject,
            text,
            html,
          }),
          new Promise((_, reject) => {
            timeoutHandle = setTimeout(() => {
              const timeoutErr = new Error("SMTP notification timed out") as Error & { code?: string };
              timeoutErr.code = "ETIMEDOUT";
              reject(timeoutErr);
            }, timeoutMs);
          }),
        ]);

        return {
          status: "SENT",
          sentAt: new Date(),
          error: null,
        };
      } catch (err) {
        return {
          status: "FAILED",
          error: sanitizeErrorMessage(err),
        };
      } finally {
        if (timeoutHandle) clearTimeout(timeoutHandle);
        if (typeof transporter?.close === "function") {
          try {
            transporter.close();
          } catch (_closeErr) {
            // Best-effort cleanup of SMTP transport socket
          }
        }
      }
    },
  };
}
