/**
 * Role-based access control decorator.
 * Usage: @Roles('admin', 'manager')
 */
import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
