import nodemailer, { type Mail } from 'nodemailer';

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Optional override of the configured sender (from `settings`). */
  from?: { name: string; address: string };
}

export interface MailProvider {
  readonly name: string;
  send(message: MailMessage): Promise<{ messageId: string }>;
}

export interface SmtpOptions {
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  pass?: string;
  from: { name: string; address: string };
  /**
   * Drop messages to reserved test domains (`.example`, `.test`, `.invalid`, `.localhost`, `example.com/net/org`).
   * On staging the synthetic data uses them: a real SMTP server would accept them and bounce every one back to
   * the sender's mailbox. Off in development, where Mailpit catches everything.
   */
  skipReservedDomains?: boolean;
}

/** Message id returned for a message that was not sent because its recipient is a reserved test domain. */
export const SKIPPED_RESERVED_DOMAIN = 'skipped-reserved-domain';

const RESERVED_TLDS = new Set(['example', 'test', 'invalid', 'localhost']);
const RESERVED_DOMAINS = new Set(['example.com', 'example.net', 'example.org']);

/** RFC 2606 / RFC 6761 reserved names: they never receive real mail. */
export function isReservedDomain(email: string): boolean {
  const domain = email.trim().toLowerCase().split('@').pop()!.replace(/\.$/, '');
  const labels = domain.split('.');
  return RESERVED_TLDS.has(labels[labels.length - 1]) || RESERVED_DOMAINS.has(labels.slice(-2).join('.'));
}

/** SMTP adapter (Google Workspace in staging/production, Mailpit in development). */
export class SmtpMailProvider implements MailProvider {
  readonly name = 'smtp';
  private readonly transporter: Mail;

  constructor(private readonly options: SmtpOptions) {
    this.transporter = nodemailer.createTransport({
      host: options.host,
      port: options.port,
      secure: options.secure,
      auth: options.user ? { user: options.user, pass: options.pass } : undefined,
      // The magic link request waits for the send: fail in seconds, not in the 2-minute default.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 30_000,
    });
  }

  async send(message: MailMessage): Promise<{ messageId: string }> {
    if (this.options.skipReservedDomains && isReservedDomain(message.to)) return { messageId: SKIPPED_RESERVED_DOMAIN };
    const from = message.from ?? this.options.from;
    const info = await this.transporter.sendMail({
      from: { name: from.name, address: from.address },
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    });
    return { messageId: info.messageId };
  }
}

/** Test servers without email integration: drops every message (the magic link is shown on screen). */
export class DisabledMailProvider implements MailProvider {
  readonly name = 'disabled';
  async send(_message: MailMessage): Promise<{ messageId: string }> {
    return { messageId: 'disabled' };
  }
}

/** In-memory adapter for tests and the local in-memory dev mode. Never used in production. */
export class MemoryMailProvider implements MailProvider {
  readonly name = 'memory';
  readonly outbox: (MailMessage & { messageId: string; sentAt: Date })[] = [];

  async send(message: MailMessage): Promise<{ messageId: string }> {
    const messageId = `mem-${this.outbox.length + 1}`;
    this.outbox.push({ ...message, messageId, sentAt: new Date() });
    return { messageId };
  }

  clear(): void {
    this.outbox.length = 0;
  }
}
