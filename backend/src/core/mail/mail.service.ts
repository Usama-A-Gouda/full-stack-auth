import {
  Injectable,
  Logger,
  OnModuleDestroy,
  ServiceUnavailableException,
} from '@nestjs/common';
import nodemailer, { Transporter } from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport';
import { AppConfig } from '@/core/config/config.module';
import { ERROR_CODES, errorBody } from '@/core/constants/error-codes';

@Injectable()
export class MailService implements OnModuleDestroy {
  private readonly transport: Transporter<SMTPTransport.SentMessageInfo>;
  private readonly logger = new Logger(MailService.name);
  constructor(private readonly config: AppConfig) {
    const settings = config.values;
    this.transport = nodemailer.createTransport({
      host: settings.SMTP_HOST,
      port: settings.SMTP_PORT,
      secure: settings.SMTP_SECURE,
      requireTLS: settings.SMTP_REQUIRE_TLS,
      auth:
        settings.SMTP_USER && settings.SMTP_PASS
          ? { user: settings.SMTP_USER, pass: settings.SMTP_PASS }
          : undefined,
      connectionTimeout: 3000,
      greetingTimeout: 3000,
      socketTimeout: 10000,
      logger: false,
      debug: false,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  }
  async sendVerification(email: string, code: string): Promise<void> {
    try {
      const result = await this.transport.sendMail({
        from: this.config.values.SMTP_FROM,
        to: email,
        subject: 'Verify your email',
        text: `Your verification code is: ${code}\nThis code expires in ${this.config.values.OTP_TTL_SECONDS} seconds. If you did not request it, ignore this email.`,
      });
      if (result.accepted.length !== 1 || result.rejected.length !== 0)
        throw new Error('SMTP did not accept the recipient');
    } catch {
      this.logger.warn({ event: 'verification_email_delivery_failed' });
      throw new ServiceUnavailableException(
        errorBody(ERROR_CODES.EMAIL_DELIVERY_FAILED),
      );
    }
  }
  onModuleDestroy(): void {
    this.transport.close();
  }
}
