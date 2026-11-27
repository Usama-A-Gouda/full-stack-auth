import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { USER_MODEL, userSchema } from '@/features/auth/user.model';
import { AuthController } from '@/features/auth/auth.controller';
import { AuthService } from '@/features/auth/auth.service';
import { AuthSessionService } from '@/features/auth/auth-session.service';
import { MailModule } from '@/core/mail/mail.module';
import { EmailVerificationService } from '@/features/auth/email-verification.service';
import { ResendLimitService } from '@/features/auth/resend-limit.service';
import { AuthGuard } from '@/features/auth/auth.guard';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: USER_MODEL, schema: userSchema }]),
    JwtModule.register({}),
    MailModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthSessionService,
    AuthGuard,
    EmailVerificationService,
    ResendLimitService,
  ],
})
export class AuthModule {}
