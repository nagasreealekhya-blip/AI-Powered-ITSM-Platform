/**
 * RolesGuard Unit Tests
 * Covers role-based access control guard.
 */
import { RolesGuard } from '../../common/guards/roles.guard';
import { Reflector } from '@nestjs/core';
import { ForbiddenException } from '@nestjs/common';

describe('RolesGuard', () => {
  let guard: RolesGuard;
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

    guard = new RolesGuard(mockReflector);
  });

  describe('canActivate', () => {
    it('should return true when no roles are required', () => {
      mockReflector.get = jest.fn().mockReturnValue(null);
      mockContext.switchToHttp = jest.fn(() => ({
        getRequest: jest.fn().mockReturnValue({ user: { roles: [] } }),
      }));

      const result = guard.canActivate(mockContext as any);
      expect(result).toBe(true);
    });

    it('should return true when user has required role', () => {
      mockReflector.get = jest.fn().mockReturnValue(['admin']);
      mockContext.switchToHttp = jest.fn(() => ({
        getRequest: jest.fn().mockReturnValue({ user: { roles: ['admin', 'user'] } }),
      }));

      const result = guard.canActivate(mockContext as any);
      expect(result).toBe(true);
    });

    it('should throw ForbiddenException when user lacks required role', () => {
      mockReflector.get = jest.fn().mockReturnValue(['admin']);
      mockContext.switchToHttp = jest.fn(() => ({
        getRequest: jest.fn().mockReturnValue({ user: { roles: ['user'] } }),
      }));

      expect(() => guard.canActivate(mockContext as any)).toThrow(
        ForbiddenException,
      );
    });

    it('should throw ForbiddenException when user has no roles', () => {
      mockReflector.get = jest.fn().mockReturnValue(['admin']);
      mockContext.switchToHttp = jest.fn(() => ({
        getRequest: jest.fn().mockReturnValue({ user: {} }),
      }));

      expect(() => guard.canActivate(mockContext as any)).toThrow(
        ForbiddenException,
      );
    });
  });
});
