import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: nodemailer.Transporter | null;

  constructor(private readonly config: ConfigService) {
    const host = this.config.get<string>('SMTP_HOST')?.trim();
    const port = Number(this.config.get<string>('SMTP_PORT') ?? '587');
    const user = this.config.get<string>('SMTP_USER')?.trim();
    const pass = this.config.get<string>('SMTP_PASS')?.trim();
    if (!host) {
      this.transporter = null;
      return;
    }
    this.transporter = nodemailer.createTransport({
      host,
      port: Number.isFinite(port) ? port : 587,
      secure: this.config.get<string>('SMTP_SECURE') === 'true',
      auth: user && pass ? { user, pass } : undefined,
    });
  }

  isConfigured(): boolean {
    return this.transporter !== null;
  }

  async sendText(params: { to: string; subject: string; text: string }): Promise<boolean> {
    if (!this.transporter) {
      this.logger.debug(`[email skipped] ${params.subject}`);
      return false;
    }
    const from =
      this.config.get<string>('EMAIL_FROM')?.trim() ??
      this.config.get<string>('SMTP_USER')?.trim() ??
      'noreply@localhost';
    try {
      await this.transporter.sendMail({
        from,
        to: params.to,
        subject: params.subject,
        text: params.text,
      });
      return true;
    } catch (e) {
      this.logger.warn(
        `sendMail failed: ${e instanceof Error ? e.message : String(e)}`,
      );
      return false;
    }
  }
}
