import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { env } from '../config/env';
import { DEFAULT_TENANT_ID } from '@resolveiq/shared';
import type { AuthUser } from '../common/auth-user';

interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  tenantId?: string;
  firstName?: string | null;
  lastName?: string | null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: env.JWT_ACCESS_SECRET,
    });
  }

  validate(payload: JwtPayload): AuthUser {
    return {
      id: payload.sub,
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
      tenantId: payload.tenantId ?? DEFAULT_TENANT_ID,
      firstName: payload.firstName ?? null,
      lastName: payload.lastName ?? null,
    };
  }
}
