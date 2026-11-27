import {
  ForbiddenException,
  Injectable,
  Logger,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import { createHash, randomBytes } from 'node:crypto';
import * as argon2 from 'argon2';
import { AppConfig } from '@/core/config/config.module';
import { ERROR_CODES, errorBody } from '@/core/constants/error-codes';
import { requireDatabase } from '@/core/database/require-database';
import { ApiException, RateLimitException } from '@/core/filters/api.exception';
import { StartupDependencyError } from '@/core/logging/safe-error';
import { RedisRateLimitStorage } from '@/core/redis/redis-rate-limit.storage';
import { EmailVerificationService } from '@/features/auth/email-verification.service';
import { AuthSessionService } from '@/features/auth/auth-session.service';
import {
  SessionClaims,
  SigninRequest,
  SigninResult,
  SignupRequest,
  UserResponse,
} from '@/features/auth/auth.types';
import { USER_MODEL, User } from '@/features/auth/user.model';

const HASH_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

@Injectable()
export class AuthService implements OnModuleInit {
  private dummyHash = '';
  private readonly logger = new Logger(AuthService.name);
  constructor(
    @InjectModel(USER_MODEL) private readonly users: Model<User>,
    @InjectConnection() private readonly connection: Connection,
    private readonly sessions: AuthSessionService,
    private readonly limits: RedisRateLimitStorage,
    private readonly config: AppConfig,
    private readonly verification: EmailVerificationService,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.users.init();
    } catch {
      throw new StartupDependencyError('user-index');
    }
    this.dummyHash = await argon2.hash(randomBytes(32), HASH_OPTIONS);
  }

  private response(user: User): UserResponse {
    return { id: user._id.toHexString(), name: user.name, email: user.email };
  }

  async signup(input: SignupRequest): Promise<UserResponse> {
    requireDatabase(this.connection);
    const passwordHash = await argon2.hash(input.password, HASH_OPTIONS);
    let user: User;
    try {
      user = await this.users.create({
        name: input.name,
        email: input.email,
        passwordHash,
      });
    } catch (error: unknown) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 11000
      )
        throw new ApiException(
          409,
          errorBody(ERROR_CODES.EMAIL_ALREADY_EXISTS, 'email').errors,
        );
      throw error;
    }
    this.logger.log({ event: 'auth_account_created' });
    await this.verification.sendInitial(user.email, user._id);
    this.logger.log({ event: 'auth_signup_succeeded' });
    return this.response(user);
  }

  async signin(input: SigninRequest): Promise<SigninResult> {
    const config = this.config.values;
    const key = createHash('sha256').update(input.email).digest('hex');
    const limit = await this.limits.increment(
      key,
      config.RATE_SIGNIN_ACCOUNT_TTL_MS,
      config.RATE_SIGNIN_ACCOUNT_LIMIT,
      config.RATE_SIGNIN_ACCOUNT_TTL_MS,
      'signin-account',
    );
    if (limit.isBlocked) throw new RateLimitException(limit.timeToBlockExpire);
    requireDatabase(this.connection);
    const user = await this.users
      .findOne({ email: input.email })
      .select('+passwordHash')
      .exec();
    const valid = await argon2.verify(
      user?.passwordHash ?? this.dummyHash,
      input.password,
    );
    if (!user || !valid)
      throw new UnauthorizedException(
        errorBody(ERROR_CODES.INVALID_CREDENTIALS),
      );
    if (!user.isEmailVerified)
      throw new ForbiddenException(errorBody(ERROR_CODES.EMAIL_NOT_VERIFIED));
    const token = await this.sessions.issue(user._id.toHexString());
    this.logger.log({ event: 'auth_signin_succeeded' });
    return { user: this.response(user), token };
  }

  async me(claims: SessionClaims): Promise<UserResponse> {
    requireDatabase(this.connection);
    const user = await this.users.findById(claims.sub).exec();
    if (!user || !user.isEmailVerified)
      throw new UnauthorizedException(errorBody(ERROR_CODES.INVALID_SESSION));
    return this.response(user);
  }

  async logout(claims: SessionClaims): Promise<void> {
    await this.sessions.revoke(claims);
    this.logger.log({ event: 'auth_logout_succeeded' });
  }
}
