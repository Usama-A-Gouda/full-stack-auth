import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AuthSessionService } from '@/features/auth/auth-session.service';
import { SessionRequest } from '@/features/auth/auth.types';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly sessions: AuthSessionService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SessionRequest>();
    request.auth = await this.sessions.authenticate(request.headers.cookie);
    return true;
  }
}
