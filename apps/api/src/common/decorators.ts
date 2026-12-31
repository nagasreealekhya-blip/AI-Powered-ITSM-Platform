import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Permission } from '@resolveiq/shared';
import type { AuthUser } from './auth-user';

export const IS_PUBLIC_KEY = 'isPublic';
/** Mark a route (or controller) as accessible without a bearer token. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const PERMISSIONS_KEY = 'requiredPermissions';
/** Require one or more permissions (ALL must be present). */
export const RequirePermissions = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export const ROLES_KEY = 'requiredRoles';
/** Require one of the listed roles. */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

/** Inject the authenticated user (JWT payload) into a controller parameter. */
export const CurrentUser = createParamDecorator(
  (data: keyof AuthUser | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as AuthUser | undefined;
    return data && user ? user[data] : user;
  },
);
