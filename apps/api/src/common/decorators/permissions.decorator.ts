/**
 * Permission-based access control decorator.
 * Usage: @Permissions('tickets:create', 'tickets:update')
 */
import { SetMetadata } from '@nestjs/common';

export const PERMISSIONS_KEY = 'permissions';
export const Permissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
