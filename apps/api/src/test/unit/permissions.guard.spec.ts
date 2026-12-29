/**
 * PermissionsGuard Unit Tests
 * Covers permission-based access control guard.
 */
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Reflector } from '@nestjs/core';
import { ForbiddenException } from '@nestjs/common';

describe('PermissionsGuard', () => {
  let guard: PermissionsGuard;
  let mockReflector: any;
  let mockContext: any;

  beforeEach(() => {
    mockReflector = {
      get: jest.fn(),
    };
    mockContext = {
      getHandler: jest.fn(),
      switchToHttp: jest.fn(() => ({
        getRequest: jest.fn(),
      })),
    };

    guard = new PermissionsGuard(mockReflector);
  });

  describe('canActivate', () => {
    it('should return true when no permissions are required', () => {
      mockReflector.get = jest.fn().mockReturnValue(null);
      mockContext.switchToHttp = jest.fn(() => ({
        getRequest: jest.fn().mockReturnValue({ user: { permissions: [] } }),
      }));

      const result = guard.canActivate(mockContext as any);
      expect(result).toBe(true);
    });

    it('should return true when user has required permission', () => {
      mockReflector.get = jest.fn().mockReturnValue(['tickets:read']);
      mockContext.switchToHttp = jest.fn(() => ({
        getRequest: jest.fn().mockReturnValue({
          user: { permissions: ['tickets:read', 'tickets:write'] },
        }),
      }));

      const result = guard.canActivate(mockContext as any);
      expect(result).toBe(true);
    });

    it('should throw ForbiddenException when user lacks required permission', () => {
      mockReflector.get = jest.fn().mockReturnValue(['tickets:delete']);
      mockContext.switchToHttp = jest.fn(() => ({
        getRequest: jest.fn().mockReturnValue({
          user: { permissions: ['tickets:read'] },
        }),
      }));

      expect(() => guard.canActivate(mockContext as any)).toThrow(
        ForbiddenException,
      );
    });

    it('should throw ForbiddenException when user has no permissions', () => {
      mockReflector.get = jest.fn().mockReturnValue(['tickets:delete']);
      mockContext.switchToHttp = jest.fn(() => ({
        getRequest: jest.fn().mockReturnValue({ user: {} }),
      }));

      expect(() => guard.canActivate(mockContext as any)).toThrow(
        ForbiddenException,
      );
    });
  });
});
