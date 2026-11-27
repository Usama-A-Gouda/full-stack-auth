import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { createHmac, randomInt } from 'node:crypto';
import { AppConfig } from '@/core/config/config.module';
import { ERROR_CODES, errorBody } from '@/core/constants/error-codes';
import { requireDatabase } from '@/core/database/require-database';
import { MailService } from '@/core/mail/mail.service';
import { VerifyEmailRequest } from '@/features/auth/auth.types';
import { ResendLimitService } from '@/features/auth/resend-limit.service';
import { USER_MODEL, User } from '@/features/auth/user.model';

const MAX_ATTEMPTS = 5;

@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);
  constructor(
    @InjectModel(USER_MODEL) private readonly users: Model<User>,
    @InjectConnection() private readonly connection: Connection,
    private readonly limits: ResendLimitService,
    private readonly mail: MailService,
    private readonly config: AppConfig,
  ) {}

  private digest(email: string, code: string): string {
    return createHmac('sha256', this.config.values.OTP_HMAC_SECRET)
      .update(`${email}\0${code}`)
      .digest('hex');
  }

  private async deliver(email: string, userId: Types.ObjectId): Promise<void> {
    for (let attempt = 0; attempt < 10; attempt++) {
      const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
      const digest = this.digest(email, code);
      const updated = await this.users.updateOne(
        { _id: userId, isEmailVerified: false, otpDigest: { $ne: digest } },
        {
          $set: {
            otpDigest: digest,
            otpExpiresAt: new Date(
              Date.now() + this.config.values.OTP_TTL_SECONDS * 1000,
            ),
            otpAttempts: 0,
          },
        },
      );
      if (updated.matchedCount !== 1) {
        // A collision retries; an account verified concurrently stops delivery.
        const user = await this.users
          .findById(userId)
          .select('+otpDigest')
          .exec();
        if (!user || user.isEmailVerified) return;
        continue;
      }
      try {
        await this.mail.sendVerification(email, code);
      } catch (error: unknown) {
        // This condition cannot remove an OTP issued by a later resend.
        await this.users.updateOne(
          { _id: userId, otpDigest: digest, isEmailVerified: false },
          { $unset: { otpDigest: '', otpExpiresAt: '', otpAttempts: '' } },
        );
        throw error;
      }
      this.logger.log({ event: 'verification_email_accepted' });
      return;
    }
    throw new ServiceUnavailableException(
      errorBody(ERROR_CODES.DEPENDENCY_UNAVAILABLE),
    );
  }

  async sendInitial(email: string, userId: Types.ObjectId): Promise<void> {
    requireDatabase(this.connection);
    // A missing-account resend must never prevent this account's first code.
    await this.limits.startInitialCooldown(email);
    await this.deliver(email, userId);
  }

  async resend(email: string): Promise<void> {
    requireDatabase(this.connection);
    const user = await this.users.findOne({ email }).exec();
    await this.limits.reserveResend(email);
    if (user && !user.isEmailVerified) await this.deliver(email, user._id);
    this.logger.log({ event: 'auth_resend_completed' });
  }

  async verify(input: VerifyEmailRequest): Promise<void> {
    requireDatabase(this.connection);
    const user = await this.users
      .findOne({ email: input.email, isEmailVerified: false })
      .select('+otpDigest otpExpiresAt otpAttempts')
      .exec();
    if (
      !user ||
      !user.otpDigest ||
      !user.otpExpiresAt ||
      user.otpExpiresAt <= new Date()
    )
      throw new BadRequestException(
        errorBody(ERROR_CODES.OTP_INVALID_OR_EXPIRED),
      );
    if ((user.otpAttempts ?? 0) >= MAX_ATTEMPTS)
      throw new BadRequestException(
        errorBody(ERROR_CODES.OTP_ATTEMPTS_EXCEEDED),
      );

    const current = user.otpDigest;
    const filter = {
      _id: user._id,
      isEmailVerified: false,
      otpDigest: current,
      otpExpiresAt: { $gt: new Date() },
      otpAttempts: { $lt: MAX_ATTEMPTS },
    };
    if (this.digest(input.email, input.otp) === current) {
      const updated = await this.users.updateOne(filter, {
        $set: { isEmailVerified: true },
        $unset: { otpDigest: '', otpExpiresAt: '', otpAttempts: '' },
      });
      if (updated.matchedCount === 1) {
        this.logger.log({ event: 'auth_email_verified' });
        return;
      }
    } else {
      const updated = await this.users.findOneAndUpdate(
        filter,
        { $inc: { otpAttempts: 1 } },
        { new: true, projection: { otpAttempts: 1 } },
      );
      if (updated && (updated.otpAttempts ?? 0) >= MAX_ATTEMPTS)
        throw new BadRequestException(
          errorBody(ERROR_CODES.OTP_ATTEMPTS_EXCEEDED),
        );
    }
    throw new BadRequestException(
      errorBody(ERROR_CODES.OTP_INVALID_OR_EXPIRED),
    );
  }
}
