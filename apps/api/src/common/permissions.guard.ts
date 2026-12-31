import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { roleHasPermission, type Permission } from '@resolveiq/shared';
import { PERMISSIONS_KEY, ROLES_KEY } from './decorators';
import type { AuthUser } from './auth-user';

/**
 * Global authorization guard. Runs after authentication.
 * - @RequirePermissions('x:y') -> user's role must include every permission.
 * - @Roles('ADMIN')            -> user's role must be one of the listed roles.
 * When neither decorator is present the request is allowed (still authenticated).
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<Permission[] | undefined>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    const requiredRoles = this.reflector.getAllAndOverride<string[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthUser | undefined;

    if (requiredRoles?.length) {
      if (!user || !requiredRoles.includes(user.role)) {
        throw new ForbiddenException('Your role cannot perform this action');
      }
    }

    if (requiredPermissions?.length) {
      if (!user) throw new ForbiddenException('Authentication required');
      const missing = requiredPermissions.filter((p) => !roleHasPermission(user.role, p));
      if (missing.length) {
        throw new ForbiddenException(`Missing permission: ${missing.join(', ')}`);
      }
    }

    return true;
  }
}
