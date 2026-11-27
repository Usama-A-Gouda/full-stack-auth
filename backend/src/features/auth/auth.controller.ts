import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { JoiValidationPipe } from '@/core/pipes/joi-validation.pipe';
import { AuthOpenApi } from '@/features/auth/auth.openapi';
import { ERROR_CODES, errorBody } from '@/core/constants/error-codes';
import { EmailVerificationService } from '@/features/auth/email-verification.service';
import { AuthService } from '@/features/auth/auth.service';
import {
  AUTH_COOKIE,
  AuthSessionService,
} from '@/features/auth/auth-session.service';
import { AuthGuard } from '@/features/auth/auth.guard';
import {
  signinSchema,
  signupSchema,
  verifyEmailSchema,
  resendVerificationSchema,
} from '@/features/auth/auth.schema';
import type {
  SessionClaims,
  SessionRequest,
  SigninRequest,
  SignupRequest,
  UserEnvelope,
  VerifyEmailRequest,
  ResendVerificationRequest,
} from '@/features/auth/auth.types';

function session(request: SessionRequest): SessionClaims {
  if (!request.auth)
    throw new UnauthorizedException(errorBody(ERROR_CODES.INVALID_SESSION));
  return request.auth;
}

@AuthOpenApi.controller()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: AuthSessionService,
    private readonly verification: EmailVerificationService,
  ) {}
  @AuthOpenApi.signup()
  @Post('signup')
  async signup(
    @Body(new JoiValidationPipe(signupSchema)) body: SignupRequest,
  ): Promise<UserEnvelope> {
    return { data: await this.auth.signup(body) };
  }
  @AuthOpenApi.signin()
  @Post('signin')
  @HttpCode(200)
  async signin(
    @Body(new JoiValidationPipe(signinSchema)) body: SigninRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<UserEnvelope> {
    const result = await this.auth.signin(body);
    response.cookie(AUTH_COOKIE, result.token, {
      ...this.sessions.cookieOptions(),
      maxAge: this.sessions.cookieMaxAge(),
    });
    return { data: result.user };
  }
  @AuthOpenApi.me()
  @Get('me')
  @UseGuards(AuthGuard)
  async me(@Req() request: SessionRequest): Promise<UserEnvelope> {
    return { data: await this.auth.me(session(request)) };
  }
  @AuthOpenApi.logout()
  @Post('logout')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  async logout(
    @Req() request: SessionRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.logout(session(request));
    response.clearCookie(AUTH_COOKIE, this.sessions.cookieOptions());
  }
  @AuthOpenApi.verifyEmail()
  @Post('verify-email')
  @HttpCode(204)
  async verifyEmail(
    @Body(new JoiValidationPipe(verifyEmailSchema)) body: VerifyEmailRequest,
  ): Promise<void> {
    await this.verification.verify(body);
  }
  @AuthOpenApi.resendVerification()
  @Post('resend-verification')
  @HttpCode(204)
  async resendVerification(
    @Body(new JoiValidationPipe(resendVerificationSchema))
    body: ResendVerificationRequest,
  ): Promise<void> {
    await this.verification.resend(body.email);
  }
}
